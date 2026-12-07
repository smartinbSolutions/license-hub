import { getCollections } from "../database/mongo.js";
import { generateId, now } from "../utils/ids.js";

// One line in the audit log. `actor` is the signed-in admin (req.admin).
export async function recordAudit(entry, actor) {
  const { auditLogs } = await getCollections();

  await auditLogs.insertOne({
    id: generateId("audit"),
    createdAt: now(),
    adminEmail: actor?.email ?? "system",
    adminUid: actor?.id ?? "system",
    ...entry,
  });
}
