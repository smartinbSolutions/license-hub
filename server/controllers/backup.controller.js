import fs from "node:fs";
import * as backups from "../services/backup.service.js";
import { recordAudit } from "../services/audit.service.js";

/* ---- called by the apps (license key + device) ---- */

export const upload = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "missing_file" });

  const { licenseKey, deviceHash } = req.body ?? {};
  res.json(
    await backups.uploadBackup({
      licenseKey,
      deviceHash,
      fileBuffer: req.file.buffer,
      originalFileName: req.file.originalname,
    }),
  );
};

export const list = async (req, res) => {
  const { licenseKey, deviceHash } = req.query ?? {};
  res.json({ backups: await backups.listBackups({ licenseKey, deviceHash }) });
};

export const download = async (req, res) => {
  const { licenseKey, deviceHash } = req.query ?? {};
  const record = await backups.getBackupForDownload({
    licenseKey,
    deviceHash,
    backupId: req.params.backupId,
  });

  const filePath = backups.backupFilePath(record);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "backup_file_missing" });
  res.download(filePath, record.fileName);
};

/* ---- called by the dashboard (admin login) ---- */

export const adminList = async (req, res) =>
  res.json({ backups: await backups.listBackupsForAdmin({ licenseId: req.query.licenseId }) });

export const adminDownload = async (req, res) => {
  const { filePath, downloadName } = await backups.getBackupFileForAdmin({ id: req.params.id });
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "The file is not on this server's disk" });
  res.download(filePath, downloadName);
};

export const adminUsage = async (req, res) =>
  res.json(await backups.getStorageUsage({ licenseKey: req.query.licenseKey }));

export const adminRemove = async (req, res) => {
  const record = await backups.deleteBackupAsAdmin({ id: req.params.id });
  await recordAudit(
    {
      action: "backup.deleted",
      licenseId: record.licenseId,
      licenseKey: record.licenseKey,
      deviceHash: record.deviceHash,
      metadata: { fileName: record.fileName },
    },
    req.admin,
  );
  res.status(204).send();
};
