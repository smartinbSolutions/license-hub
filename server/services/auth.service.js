import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { getCollections } from "../database/mongo.js";
import { badRequest, forbidden } from "../utils/errors.js";
import { generateId, now } from "../utils/ids.js";

const SESSION_DAYS = 7;
const RESET_MINUTES = 30;

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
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
  return user ? publicAdmin(user) : null;
}

// The reset token is never sent back to the caller: whoever asks is not
// proven to be the admin. Until the server can send email, it is printed in
// the server log for whoever runs the server.
export async function requestPasswordReset(email) {
  const { adminUsers, adminPasswordResets } = await getCollections();
  const user = await adminUsers.findOne({ email: normalizeEmail(email) });

  if (user) {
    const token = randomBytes(24).toString("hex");
    await adminPasswordResets.insertOne({
      token,
      userId: user.id,
      used: false,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
    });
    console.log(`Password reset token for ${user.email}: ${token}`);
  }

  return { ok: true };
}

export async function resetPassword(token, password) {
  if (!token || !password || String(password).length < 8) {
    throw badRequest("Reset token and an 8+ character password are required");
  }

  const { adminUsers, adminPasswordResets, adminSessions } = await getCollections();
  const reset = await adminPasswordResets.findOne({
    token,
    used: false,
    expiresAt: { $gt: new Date() },
  });
  if (!reset) throw forbidden("Invalid or expired reset token");

  await adminUsers.updateOne(
    { id: reset.userId },
    { $set: { passwordHash: hashPassword(password), updatedAt: now() } },
  );
  await adminPasswordResets.updateOne({ token }, { $set: { used: true } });
  // A new password signs the admin out everywhere.
  await adminSessions.deleteMany({ userId: reset.userId });

  return { ok: true };
}
