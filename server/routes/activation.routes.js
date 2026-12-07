import { Router } from "express";
import * as controller from "../controllers/activation.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const activationRouter = Router();

// Called by the POS app the first time it activates (and on re-activation).
activationRouter.post("/activateLicense", asyncHandler(controller.activate));
