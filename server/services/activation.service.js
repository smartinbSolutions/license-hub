import { getCollections } from "../database/mongo.js";
import { editionFeatures, normalizeEdition } from "../config/editions.js";
import { env } from "../config/env.js";
import { badRequest, forbidden, notFound } from "../utils/errors.js";
import { generateId, now } from "../utils/ids.js";
import { withoutMongoId } from "../utils/mongo.js";
import { signPayload } from "./signer.service.js";

async function recordAttempt(request, success, failureReason) {
  const { activationAttempts } = await getCollections();

  await activationAttempts.insertOne({
    id: generateId("attempt"),
    licenseKey: request.licenseKey || null,
    deviceHash: request.deviceHash || null,
    deviceName: request.deviceName || null,
    appVersion: request.appVersion || null,
    success,
    failureReason: failureReason || null,
    createdAt: now(),
    ipAddress: request.ipAddress,
  });
}

async function fail(request, error) {
  await recordAttempt(request, false, error.message);
  throw error;
}

// Activates a POS license on one device and returns the signed payload the
// app stores as license.dat. ERP activation is separate (paused).
export async function activateLicense(request) {
  const { licenses } = await getCollections();
  const { licenseKey, deviceHash, deviceName, appVersion } = request;

  if (!licenseKey || !deviceHash) await fail(request, badRequest("missing_fields"));

  const key = String(licenseKey).trim().toUpperCase();
  const license = withoutMongoId(await licenses.findOne({ licenseKey: key }));

  if (!license) await fail(request, notFound("license_not_found"));
  if (license.status !== "active") await fail(request, forbidden("license_not_active"));
  if (new Date(license.startsAt).getTime() > Date.now()) {
    await fail(request, forbidden("license_not_started"));
  }
  if (!license.perpetual && new Date(license.expiresAt).getTime() < Date.now()) {
    await fail(request, forbidden("license_expired"));
  }

  const activations = license.activations ?? [];
  const existing = activations.find((activation) => activation.deviceHash === deviceHash);
  if (!existing && activations.length >= license.maxDevices) {
    await fail(request, forbidden("device_limit_reached"));
  }

  if (existing) {
    existing.lastSeenAt = now();
    existing.deviceName = deviceName || existing.deviceName;
    existing.appVersion = appVersion || existing.appVersion;
  } else {
    activations.push({
      deviceHash,
      deviceName: deviceName || "Unknown device",
      appVersion: appVersion || "unknown",
      activatedAt: now(),
      lastSeenAt: now(),
    });
  }

  // Everything here is signed; the app trusts nothing outside it.
  const edition = normalizeEdition(license.edition);
  const payload = {
    licenseKey: license.licenseKey,
    deviceHash,
    issuedAt: now(),
    perpetual: license.perpetual ?? false,
    expiresAt: license.expiresAt,
    maxDevices: license.maxDevices,
    edition,
    features: editionFeatures(edition),
    cloudBackupRetentionDays: env.backupRetentionDays,
  };

  await recordAttempt(request, true);
  await licenses.updateOne(
    { id: license.id },
    { $set: { activations, updatedAt: now(), updatedBy: "device-activation" } },
  );

  return { payload, signature: signPayload(payload) };
}
