import { getUserByToken } from "../services/auth.service.js";
import { forbidden } from "../utils/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function bearerToken(req) {
  const header = req.get("authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

// Puts the signed-in admin on req.admin, or answers 403.
export const requireAdmin = asyncHandler(async (req, _res, next) => {
  const user = await getUserByToken(bearerToken(req));
  if (!user) throw forbidden("Admin login required");

  // A temporary password only works for changing it.
  if (user.mustChangePassword) throw forbidden("Password change required");

  req.admin = user;
  next();
});
