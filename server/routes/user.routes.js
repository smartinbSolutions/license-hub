import { Router } from "express";
import * as controller from "../controllers/user.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Dashboard users. Mounted behind requireAdmin.
export const userRouter = Router();

userRouter.get("/", asyncHandler(controller.list));
userRouter.post("/", asyncHandler(controller.create));
userRouter.post("/:id/reset-password", asyncHandler(controller.resetPassword));
userRouter.post("/:id/active", asyncHandler(controller.setActive));
userRouter.delete("/:id", asyncHandler(controller.remove));
