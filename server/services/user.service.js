import { randomBytes } from "node:crypto";
import { getCollections } from "../database/mongo.js";
import { badRequest, conflict, notFound } from "../utils/errors.js";
import { generateId, now } from "../utils/ids.js";
import { hashPassword } from "./auth.service.js";
import { recordAudit } from "./audit.service.js";

// Dashboard users. A new user or a reset gets a temporary password that is
// shown once; the person must replace it at their first sign-in.

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();
const temporaryPassword = () => randomBytes(9).toString("base64url");

const row = ({ id, email, name, role, createdAt, mustChangePassword, disabled }) => ({
  id,
  email,
  name,
  role,
  createdAt,
  mustChangePassword: Boolean(mustChangePassword),
  disabled: Boolean(disabled),
});

export async function listUsers() {
  const { adminUsers } = await getCollections();
  return (await adminUsers.find({}).sort({ createdAt: 1 }).toArray()).map(row);
}

export async function createUser({ name, email }, actor) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(name || "").trim();
  if (!cleanName) throw badRequest("Name is required");
  if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw badRequest("A valid email is required");

  const { adminUsers } = await getCollections();
  if (await adminUsers.findOne({ email: cleanEmail })) {
    throw conflict("A user with this email already exists");
  }

  const password = temporaryPassword();
  const user = {
    id: generateId("admin"),
    email: cleanEmail,
    name: cleanName,
    role: "admin",
    passwordHash: hashPassword(password),
    mustChangePassword: true,
    createdAt: now(),
    updatedAt: now(),
  };
  await adminUsers.insertOne(user);
  await recordAudit({ action: "user.created", metadata: { email: cleanEmail } }, actor);

  return { user: row(user), temporaryPassword: password };
}

export async function resetUserPassword({ id }, actor) {
  if (id === actor.id) throw badRequest("Use Change password for your own account");

  const { adminUsers, adminSessions } = await getCollections();
  const user = await adminUsers.findOne({ id });
  if (!user) throw notFound("User not found");

  const password = temporaryPassword();
  await adminUsers.updateOne(
    { id },
    { $set: { passwordHash: hashPassword(password), mustChangePassword: true, updatedAt: now() } },
  );
  await adminSessions.deleteMany({ userId: id });
  await recordAudit({ action: "user.password_reset", metadata: { email: user.email } }, actor);

  return { temporaryPassword: password };
}

// A deactivated user cannot sign in and is signed out at once; nothing is deleted.
export async function setUserActive({ id, active }, actor) {
  if (id === actor.id) throw badRequest("You cannot deactivate your own account");

  const { adminUsers, adminSessions } = await getCollections();
  const user = await adminUsers.findOne({ id });
  if (!user) throw notFound("User not found");

  await adminUsers.updateOne({ id }, { $set: { disabled: !active, updatedAt: now() } });
  if (!active) await adminSessions.deleteMany({ userId: id });
  await recordAudit(
    { action: active ? "user.activated" : "user.deactivated", metadata: { email: user.email } },
    actor,
  );
}

export async function deleteUser({ id }, actor) {
  if (id === actor.id) throw badRequest("You cannot remove your own account");

  const { adminUsers, adminSessions } = await getCollections();
  const user = await adminUsers.findOne({ id });
  if (!user) throw notFound("User not found");

  await adminUsers.deleteOne({ id });
  await adminSessions.deleteMany({ userId: id });
  await recordAudit({ action: "user.deleted", metadata: { email: user.email } }, actor);
}
