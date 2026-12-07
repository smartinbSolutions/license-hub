import { Router } from "express";
import * as controller from "../controllers/license.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const licenseRouter = Router();

licenseRouter.get("/", asyncHandler(controller.list));
licenseRouter.get("/:id", asyncHandler(controller.get));
licenseRouter.post("/", asyncHandler(controller.create));
licenseRouter.patch("/:id", asyncHandler(controller.update));
licenseRouter.post("/:id/reset-devices", asyncHandler(controller.resetDevices));
licenseRouter.delete("/:id", asyncHandler(controller.remove));
