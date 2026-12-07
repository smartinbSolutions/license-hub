import { Router } from "express";
import * as controller from "../controllers/auth.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authRouter = Router();

authRouter.get("/me", asyncHandler(controller.me));
authRouter.post("/login", asyncHandler(controller.login));
authRouter.post("/logout", asyncHandler(controller.logout));
authRouter.post("/request-password-reset", asyncHandler(controller.requestPasswordReset));
authRouter.post("/reset-password", asyncHandler(controller.resetPassword));
