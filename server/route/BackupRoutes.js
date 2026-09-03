import { Router } from "express";
import multer from "multer";
import fs from "node:fs";
import {
  uploadBackup,
  listCloudBackups,
  getCloudBackupForDownload,
} from "../service/BackupService.js";

// Memory storage, not disk storage — with multer's diskStorage, fields
// sent AFTER the file part in the multipart stream aren't available yet
// inside destination()/filename() callbacks, which would break reading
// licenseKey/deviceHash from req.body at exactly the point we need them.
// Buffering in memory sidesteps that entirely; the actual fs.writeFile
// happens in the service, once req.body is fully populated.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB ceiling, generous for a POS sqlite file
});

export const BackupRoutes = Router();

BackupRoutes.post("/upload", upload.single("file"), async (req, res, next) => {
  try {
    const { licenseKey, deviceHash } = req.body ?? {};

    if (!req.file) {
      return res.status(400).json({ error: "missing_file" });
    }

    const result = await uploadBackup({
      licenseKey,
      deviceHash,
      fileBuffer: req.file.buffer,
      originalFileName: req.file.originalname,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

BackupRoutes.get("/list", async (req, res, next) => {
  try {
    const { licenseKey, deviceHash } = req.query ?? {};
    const backups = await listCloudBackups({ licenseKey, deviceHash });
    res.json({ backups });
  } catch (error) {
    next(error);
  }
});

BackupRoutes.get("/download/:backupId", async (req, res, next) => {
  try {
    const { licenseKey, deviceHash } = req.query ?? {};
    const { backupId } = req.params;

    const record = await getCloudBackupForDownload({
      licenseKey,
      deviceHash,
      backupId,
    });

    if (!fs.existsSync(record.filePath)) {
      return res.status(404).json({ error: "backup_file_missing" });
    }

    res.download(record.filePath, record.fileName);
  } catch (error) {
    next(error);
  }
});
