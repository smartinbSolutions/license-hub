import { getCollections } from "../database/mongo.js";
import { withoutMongoId } from "../utils/mongo.js";

export async function listAuditLogs({ licenseId } = {}) {
  const { auditLogs } = await getCollections();
  const results = await auditLogs
    .find(licenseId ? { licenseId } : {}, { sort: { createdAt: -1 }, limit: 500 })
    .toArray();
  return results.map(withoutMongoId);
}

export async function listActivationAttempts() {
  const { activationAttempts } = await getCollections();
  const results = await activationAttempts
    .find({}, { sort: { createdAt: -1 }, limit: 500 })
    .toArray();
  return results.map(withoutMongoId);
}
