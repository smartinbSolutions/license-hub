import { randomBytes } from "node:crypto";
import { getCollections } from "../database/mongo.js";
import { hashPassword } from "../services/auth.service.js";
import { now } from "../utils/ids.js";

// Recovery for a locked-out admin, run on the server:
//   npm run admin:reset -- someone@example.com
// Prints a temporary password; the user must change it at the next sign-in.
const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:reset -- <email>");
  process.exit(1);
}

const { adminUsers, adminSessions } = await getCollections();
const user = await adminUsers.findOne({ email });
if (!user) {
  console.error(`No user with email ${email}`);
  process.exit(1);
}

const password = randomBytes(9).toString("base64url");
await adminUsers.updateOne(
  { id: user.id },
  { $set: { passwordHash: hashPassword(password), mustChangePassword: true, updatedAt: now() } },
);
await adminSessions.deleteMany({ userId: user.id });

console.log(`Temporary password for ${email}: ${password}`);
process.exit(0);
