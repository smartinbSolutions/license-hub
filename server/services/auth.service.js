import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { getCollections } from "../database/mongo.js";
import { badRequest, forbidden } from "../utils/errors.js";
import { generateId, now } from "../utils/ids.js";

const SESSION_DAYS = 7;

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function verifyPassword(password, storedHash) {
  const [salt, hash] = String(storedHash || "").split(":");
  if (!salt || !hash) return false;

  const actual = Buffer.from(hashPassword(password, salt).split(":")[1], "hex");
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const publicAdmin = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  mustChangePassword: Boolean(user.mustChangePassword),
});

// Creates the first admin when there is none. Without ADMIN_PASSWORD a random
// one is generated and printed once; there is no built-in default password.
export async function ensureFirstAdmin() {
  const { adminUsers } = await getCollections();
  if ((await adminUsers.countDocuments()) > 0) return;

  const email = normalizeEmail(env.adminEmail || "admin@pos-license.local");
  const password = env.adminPassword || randomBytes(9).toString("base64url");

  await adminUsers.insertOne({
    id: generateId("admin"),
    email,
    name: "Admin",
    role: "admin",
    passwordHash: hashPassword(password),
    createdAt: now(),
    updatedAt: now(),
  });

  console.log(`Created first admin: ${email}`);
  if (!env.adminPassword) console.log(`Generated password (shown once): ${password}`);
}

export async function login(email, password) {
  const { adminUsers, adminSessions } = await getCollections();
  const user = await adminUsers.findOne({ email: normalizeEmail(email) });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw forbidden("Invalid email or password");
  }
  if (user.disabled) throw forbidden("This account is deactivated");

  const token = randomBytes(32).toString("hex");
  await adminSessions.insertOne({
    token,
    userId: user.id,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });

  return { token, user: publicAdmin(user) };
}

export async function logout(token) {
  if (!token) return;
  const { adminSessions } = await getCollections();
  await adminSessions.deleteOne({ token });
}

export async function getUserByToken(token) {
  if (!token) return null;

  const { adminUsers, adminSessions } = await getCollections();
  const session = await adminSessions.findOne({ token, expiresAt: { $gt: new Date() } });
  if (!session) return null;

  const user = await adminUsers.findOne({ id: session.userId });
  return user && !user.disabled ? publicAdmin(user) : null;
}

// Signed-in users change their own password here. Their other sessions end;
// the current one stays. A temporary password (new user, reset) must go
// through this before anything else works.
export async function changeOwnPassword({ token, currentPassword, newPassword }) {
  const { adminUsers, adminSessions } = await getCollections();

  const session = await adminSessions.findOne({ token, expiresAt: { $gt: new Date() } });
  const user = session && (await adminUsers.findOne({ id: session.userId }));
  if (!user) throw forbidden("Admin login required");

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    throw forbidden("Current password is wrong");
  }
  if (String(newPassword || "").length < 8) throw badRequest("Use at least 8 characters");
  if (newPassword === currentPassword) throw badRequest("Choose a different password");

  await adminUsers.updateOne(
    { id: user.id },
    { $set: { passwordHash: hashPassword(newPassword), mustChangePassword: false, updatedAt: now() } },
  );
  await adminSessions.deleteMany({ userId: user.id, token: { $ne: token } });

  return { user: publicAdmin({ ...user, mustChangePassword: false }) };
}
