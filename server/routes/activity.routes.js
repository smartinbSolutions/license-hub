import { Router } from "express";
import * as controller from "../controllers/activity.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const auditLogRouter = Router();
export const activationAttemptRouter = Router();

auditLogRouter.get("/", asyncHandler(controller.auditLogs));
activationAttemptRouter.get("/", asyncHandler(controller.activationAttempts));
