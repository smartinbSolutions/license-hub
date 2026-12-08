import { Router } from "express";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { activationRouter } from "./activation.routes.js";
import { activationAttemptRouter, auditLogRouter } from "./activity.routes.js";
import { authRouter } from "./auth.routes.js";
import { backupAdminRouter, backupRouter } from "./backup.routes.js";
import { licenseRouter } from "./license.routes.js";
import { userRouter } from "./user.routes.js";

export const apiRouter = Router();

// Open to the apps (they prove themselves with a license key and device).
apiRouter.use("/", activationRouter);
apiRouter.use("/backups", backupRouter);

// Admin sign-in.
apiRouter.use("/auth", authRouter);

// Dashboard only.
apiRouter.use("/licenses", requireAdmin, licenseRouter);
apiRouter.use("/audit-logs", requireAdmin, auditLogRouter);
apiRouter.use("/activation-attempts", requireAdmin, activationAttemptRouter);
apiRouter.use("/admin/backups", requireAdmin, backupAdminRouter);
apiRouter.use("/admin/users", requireAdmin, userRouter);
