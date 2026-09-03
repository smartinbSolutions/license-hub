import fs from "node:fs/promises";
import path from "node:path";
import { badRequest, forbidden, notFound, conflict } from "../model/errors.js";
import { getCollections } from "../model/db.js";
import { generateId, now, FEATURES } from "../model/license.js";

// Root folder on disk where backup files actually live. Configurable via
// env so prod/staging can point at different disks without a code change.
const STORAGE_ROOT =
  process.env.BACKUP_STORAGE_DIR || path.join(process.cwd(), "storage", "backups");

function withoutMongoId(document) {
  if (!document) return null;
  const { _id, ...rest } = document;
  return rest;
}

function startOfUtcDay(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function deviceStorageDir(licenseId, deviceHash) {
  return path.join(STORAGE_ROOT, licenseId, deviceHash);
}
/**
 * Uploads one backup file for an already-activated device. Enforces:
 * - the license actually has the cloud_backup feature
 * - the device is one of this license's real activations (not just any
 *   deviceHash someone makes up)
 * - only one successful upload per calendar UTC day per device
 * Then deletes any of that device's backups older than the license's
 * cloudBackupRetentionDays.
 */
export async function uploadBackup({ licenseKey, deviceHash, fileBuffer, originalFileName }) {
  if (!licenseKey || !deviceHash || !fileBuffer?.length) {
    throw badRequest("missing_fields");
  }

  const { licenses, cloudBackups } = await getCollections();

  const key = String(licenseKey).trim().toUpperCase();
  const license = withoutMongoId(await licenses.findOne({ licenseKey: key }));

  if (!license) {
    throw notFound("license_not_found");
  }

  if (!license.features?.includes(FEATURES.CLOUD_BACKUP)) {
    throw forbidden("cloud_backup_not_included");
  }

  const isActivatedDevice = (license.activations ?? []).some(
    (activation) => activation.deviceHash === deviceHash,
  );
  if (!isActivatedDevice) {
    throw forbidden("device_not_activated");
  }

  // One-per-day check — compare against the most recent upload for this
  // exact license+device pair.
  const todayStart = startOfUtcDay(new Date());
  const existingToday = await cloudBackups.findOne({
    licenseKey: key,
    deviceHash,
    uploadedAt: { $gte: todayStart.toISOString() },
  });

  if (existingToday) {
    throw conflict("already_uploaded_today");
  }

  const targetDir = deviceStorageDir(license.id, deviceHash);
  await fs.mkdir(targetDir, { recursive: true });

  const timestamp = now().replace(/[:.]/g, "-");
  const safeOriginalName = (originalFileName || "backup.db").replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileName = `${timestamp}-${safeOriginalName}`;
  const filePath = path.join(targetDir, fileName);

  await fs.writeFile(filePath, fileBuffer);

  const record = {
    id: generateId("backup"),
    licenseKey: key,
    deviceHash,
    fileName,
    filePath,
    sizeBytes: fileBuffer.length,
    uploadedAt: now(),
  };

  await cloudBackups.insertOne(record);

  const retentionDays = license.cloudBackupRetentionDays ?? 30;
  await cleanupOldBackups({ cloudBackups, licenseKey: key, deviceHash, retentionDays });

  return {
    success: true,
    uploadedAt: record.uploadedAt,
    retentionDays,
    fileName: record.fileName,
    sizeBytes: record.sizeBytes,
  };
}

/**
 * Resolves one specific backup record for download, verifying the
 * requesting license+device actually owns it — not just any activated
 * device on the license, and not any record with a matching id from a
 * different license entirely.
 */
export async function getCloudBackupForDownload({ licenseKey, deviceHash, backupId }) {
  if (!licenseKey || !deviceHash || !backupId) {
    throw badRequest("missing_fields");
  }

  const { licenses, cloudBackups } = await getCollections();

  const key = String(licenseKey).trim().toUpperCase();
  const license = withoutMongoId(await licenses.findOne({ licenseKey: key }));

  if (!license) {
    throw notFound("license_not_found");
  }

  const isActivatedDevice = (license.activations ?? []).some(
    (activation) => activation.deviceHash === deviceHash,
  );
  if (!isActivatedDevice) {
    throw forbidden("device_not_activated");
  }

  const record = await cloudBackups.findOne({
    id: backupId,
    licenseKey: key,
    deviceHash,
  });

  if (!record) {
    throw notFound("backup_not_found");
  }

  return record;
}

async function cleanupOldBackups({ cloudBackups, licenseKey, deviceHash, retentionDays }) {
  const cutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();

  const stale = await cloudBackups
    .find({ licenseKey, deviceHash, uploadedAt: { $lt: cutoff } })
    .toArray();

  for (const record of stale) {
    // Best-effort file delete — a missing file on disk shouldn't block
    // cleaning up its metadata row, and vice versa.
    await fs.unlink(record.filePath).catch(() => {});
  }

  if (stale.length > 0) {
    await cloudBackups.deleteMany({
      licenseKey,
      deviceHash,
      uploadedAt: { $lt: cutoff },
    });
  }
}

/**
 * Lists available cloud backups for a device, most recent first — used by
 * the NoonPos restore UI to show what's available before downloading one.
 */
export async function listCloudBackups({ licenseKey, deviceHash }) {
  if (!licenseKey || !deviceHash) {
    throw badRequest("missing_fields");
  }

  const { licenses, cloudBackups } = await getCollections();

  const key = String(licenseKey).trim().toUpperCase();
  const license = withoutMongoId(await licenses.findOne({ licenseKey: key }));

  if (!license) {
    throw notFound("license_not_found");
  }

  const isActivatedDevice = (license.activations ?? []).some(
    (activation) => activation.deviceHash === deviceHash,
  );
  if (!isActivatedDevice) {
    throw forbidden("device_not_activated");
  }

  const records = await cloudBackups
    .find({ licenseKey: key, deviceHash })
    .sort({ uploadedAt: -1 })
    .toArray();

  return records.map((r) => ({
    id: r.id,
    fileName: r.fileName,
    sizeBytes: r.sizeBytes,
    uploadedAt: r.uploadedAt,
  }));
}
