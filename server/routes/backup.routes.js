import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import * as controller from "../controllers/backup.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Memory storage: the licenseKey/deviceHash fields can arrive after the file
// part, so the file is only written once the whole request has been read.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.backupMaxFileBytes },
});

// What the apps call. Identified by license key + device, not by admin login.
export const backupRouter = Router();

backupRouter.post("/upload", upload.single("file"), asyncHandler(controller.upload));
backupRouter.get("/list", asyncHandler(controller.list));
backupRouter.get("/download/:backupId", asyncHandler(controller.download));

// What the dashboard calls. Mounted behind requireAdmin.
export const backupAdminRouter = Router();

backupAdminRouter.get("/", asyncHandler(controller.adminList));
backupAdminRouter.get("/usage", asyncHandler(controller.adminUsage));
backupAdminRouter.get("/:id/download", asyncHandler(controller.adminDownload));
backupAdminRouter.delete("/:id", asyncHandler(controller.adminRemove));
