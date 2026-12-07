import * as activity from "../services/activity.service.js";

export const auditLogs = async (req, res) =>
  res.json(await activity.listAuditLogs({ licenseId: req.query.licenseId }));

export const activationAttempts = async (_req, res) =>
  res.json(await activity.listActivationAttempts());
