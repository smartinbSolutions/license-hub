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

// Records keep only the short path (license/device/file); the storage folder
// is added here, so the folder can move without breaking any record.
export const backupFilePath = (record) => path.join(env.backupDir, record.relativePath);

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
    await fs.unlink(backupFilePath(record)).catch(() => {});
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

  const fileName = `${now().replace(/[:.]/g, "-")}-${safeSegment(originalFileName || "backup.db")}`;
  const relativePath = `${safeSegment(license.id)}/${safeSegment(deviceHash)}/${fileName}`;
  const filePath = path.join(env.backupDir, relativePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, fileBuffer);

  const record = {
    id: generateId("backup"),
    licenseId: license.id,
    licenseKey: key,
    product: license.product ?? "pos",
    deviceHash,
    fileName,
    relativePath,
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

const deviceNameOf = (license, deviceHash) =>
  (license.activations ?? []).find((a) => a.deviceHash === deviceHash)?.deviceName ?? "";

// Most recent first; what the app's restore screen shows. Every activated
// device of the license can see the license's backups, so a customer who
// changes computers can still restore.
export async function listBackups({ licenseKey, deviceHash }) {
  const license = await resolveLicense({ licenseKey, deviceHash });
  const { cloudBackups } = await getCollections();

  const records = await cloudBackups
    .find({ licenseKey: license.licenseKey })
    .sort({ uploadedAt: -1 })
    .toArray();

  return records.map(({ id, fileName, sizeBytes, uploadedAt, deviceHash: from }) => ({
    id,
    fileName,
    sizeBytes,
    uploadedAt,
    deviceHash: from,
    deviceName: deviceNameOf(license, from),
  }));
}

// The record for one backup, only if it belongs to this license.
export async function getBackupForDownload({ licenseKey, deviceHash, backupId }) {
  if (!backupId) throw badRequest("missing_fields");

  const license = await resolveLicense({ licenseKey, deviceHash });
  const { cloudBackups } = await getCollections();

  const record = await cloudBackups.findOne({ id: backupId, licenseKey: license.licenseKey });
  if (!record) throw notFound("backup_not_found");

  return record;
}

/* ---------------- admin (dashboard) ---------------- */

// Customer and computer names come from the license, so the dashboard never
// has to show hashes.
export async function listBackupsForAdmin({ licenseId } = {}) {
  const { cloudBackups, licenses } = await getCollections();
  const records = await cloudBackups
    .find(licenseId ? { licenseId } : {}, { sort: { uploadedAt: -1 }, limit: 1000 })
    .toArray();

  const owners = new Map(
    (await licenses.find({ id: { $in: [...new Set(records.map((r) => r.licenseId))] } }).toArray()).map(
      (l) => [l.id, l],
    ),
  );

  return records.map(({ _id, relativePath, ...rest }) => {
    const license = owners.get(rest.licenseId);
    return {
      ...rest,
      customerName: license?.customerName ?? "",
      deviceName: license ? deviceNameOf(license, rest.deviceHash) : "",
    };
  });
}

// File to hand to the customer, named "Customer_Computer_2026-12-08.db".
export async function getBackupFileForAdmin({ id }) {
  const { cloudBackups, licenses } = await getCollections();
  const record = await cloudBackups.findOne({ id });
  if (!record) throw notFound("backup_not_found");

  const license = await licenses.findOne({ id: record.licenseId });
  const clean = (value) => String(value ?? "").trim().replace(/[\\/:*?"<>|\s]+/g, "_");
  const parts = [
    clean(license?.customerName),
    clean(license ? deviceNameOf(license, record.deviceHash) : ""),
    record.uploadedAt.slice(0, 10),
  ].filter(Boolean);

  return {
    filePath: backupFilePath(record),
    downloadName: `${parts.join("_")}${path.extname(record.fileName) || ".db"}`,
  };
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
