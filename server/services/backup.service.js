import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { FEATURES, licenseHasFeature } from "../config/editions.js";
import { getCollections } from "../database/mongo.js";
import { badRequest, conflict, forbidden, notFound, tooLarge } from "../utils/errors.js";
import { generateId, now } from "../utils/ids.js";
import { withoutMongoId } from "../utils/mongo.js";

// The backup manager does not know which product a license belongs to: it
// only needs a license key, a device that license activated, and the
// cloud_backup feature. NoonPOS uses it today; ERP can use it unchanged.

const safeSegment = (value) => String(value).replace(/[^a-zA-Z0-9._-]/g, "_");

function startOfUtcDay(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Every request from a device goes through these checks.
async function resolveLicense({ licenseKey, deviceHash }) {
  if (!licenseKey || !deviceHash) throw badRequest("missing_fields");

  const { licenses } = await getCollections();
  const key = String(licenseKey).trim().toUpperCase();
  const license = withoutMongoId(await licenses.findOne({ licenseKey: key }));

  if (!license) throw notFound("license_not_found");
  if (license.status !== "active") throw forbidden("license_not_active");
  if (!licenseHasFeature(license, FEATURES.CLOUD_BACKUP)) {
    throw forbidden("cloud_backup_not_included");
  }

  const activated = (license.activations ?? []).some((a) => a.deviceHash === deviceHash);
  if (!activated) throw forbidden("device_not_activated");

  return license;
}

async function storageUsedBytes(licenseKey) {
  const { cloudBackups } = await getCollections();
  const [row] = await cloudBackups
    .aggregate([
      { $match: { licenseKey } },
      { $group: { _id: null, total: { $sum: "$sizeBytes" } } },
    ])
    .toArray();
  return row?.total ?? 0;
}

async function deleteRecords(records) {
  const { cloudBackups } = await getCollections();

  for (const record of records) {
    // A missing file must not block cleaning up its record.
    await fs.unlink(record.filePath).catch(() => {});
  }
  if (records.length > 0) {
    await cloudBackups.deleteMany({ id: { $in: records.map((record) => record.id) } });
  }
}

async function cleanupOldBackups({ licenseKey, deviceHash, retentionDays }) {
  const { cloudBackups } = await getCollections();
  const cutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();
  const stale = await cloudBackups
    .find({ licenseKey, deviceHash, uploadedAt: { $lt: cutoff } })
    .toArray();
  await deleteRecords(stale);
}

// One upload per device per UTC day, within the license's storage allowance.
export async function uploadBackup({ licenseKey, deviceHash, fileBuffer, originalFileName }) {
  if (!fileBuffer?.length) throw badRequest("missing_fields");

  const license = await resolveLicense({ licenseKey, deviceHash });
  const key = license.licenseKey;
  const { cloudBackups } = await getCollections();

  const today = await cloudBackups.findOne({
    licenseKey: key,
    deviceHash,
    uploadedAt: { $gte: startOfUtcDay(new Date()).toISOString() },
  });
  if (today) throw conflict("already_uploaded_today");

  const used = await storageUsedBytes(key);
  if (used + fileBuffer.length > env.backupMaxBytesPerLicense) {
    throw tooLarge("storage_quota_exceeded");
  }

  const dir = path.join(env.backupDir, safeSegment(license.id), safeSegment(deviceHash));
  await fs.mkdir(dir, { recursive: true });

  const fileName = `${now().replace(/[:.]/g, "-")}-${safeSegment(originalFileName || "backup.db")}`;
  const filePath = path.join(dir, fileName);
  await fs.writeFile(filePath, fileBuffer);

  const record = {
    id: generateId("backup"),
    licenseId: license.id,
    licenseKey: key,
    product: license.product ?? "pos",
    deviceHash,
    fileName,
    filePath,
    sizeBytes: fileBuffer.length,
    uploadedAt: now(),
  };
  await cloudBackups.insertOne(record);

  const retentionDays = env.backupRetentionDays;
  await cleanupOldBackups({ licenseKey: key, deviceHash, retentionDays });

  return {
    success: true,
    uploadedAt: record.uploadedAt,
    retentionDays,
    fileName: record.fileName,
    sizeBytes: record.sizeBytes,
  };
}

// Most recent first; what the app's restore screen shows.
export async function listBackups({ licenseKey, deviceHash }) {
  const license = await resolveLicense({ licenseKey, deviceHash });
  const { cloudBackups } = await getCollections();

  const records = await cloudBackups
    .find({ licenseKey: license.licenseKey, deviceHash })
    .sort({ uploadedAt: -1 })
    .toArray();

  return records.map(({ id, fileName, sizeBytes, uploadedAt }) => ({
    id,
    fileName,
    sizeBytes,
    uploadedAt,
  }));
}

// The record for one backup, only if this license and device own it.
export async function getBackupForDownload({ licenseKey, deviceHash, backupId }) {
  if (!backupId) throw badRequest("missing_fields");

  const license = await resolveLicense({ licenseKey, deviceHash });
  const { cloudBackups } = await getCollections();

  const record = await cloudBackups.findOne({
    id: backupId,
    licenseKey: license.licenseKey,
    deviceHash,
  });
  if (!record) throw notFound("backup_not_found");

  return record;
}

/* ---------------- admin (dashboard) ---------------- */

export async function listBackupsForAdmin({ licenseId } = {}) {
  const { cloudBackups } = await getCollections();
  const records = await cloudBackups
    .find(licenseId ? { licenseId } : {}, { sort: { uploadedAt: -1 }, limit: 500 })
    .toArray();

  return records.map(({ _id, filePath, ...rest }) => rest);
}

export async function getStorageUsage({ licenseKey }) {
  const key = String(licenseKey || "").trim().toUpperCase();
  return {
    usedBytes: await storageUsedBytes(key),
    maxBytes: env.backupMaxBytesPerLicense,
  };
}

export async function deleteBackupAsAdmin({ id }) {
  const { cloudBackups } = await getCollections();
  const record = await cloudBackups.findOne({ id });
  if (!record) throw notFound("backup_not_found");
  await deleteRecords([record]);
  return record;
}
