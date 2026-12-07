import { getCollections } from "../database/mongo.js";
import {
  publicLicense,
  requireLicenseFields,
  sanitizeLicenseInput,
  sanitizeLicenseUpdates,
} from "../models/license.model.js";
import { conflict, notFound } from "../utils/errors.js";
import { env } from "../config/env.js";
import { editionFeatures } from "../config/editions.js";
import { generateId, hashLicenseKey, now } from "../utils/ids.js";
import { withoutMongoId } from "../utils/mongo.js";
import { recordAudit } from "./audit.service.js";

async function findLicenseOrThrow(id) {
  const { licenses } = await getCollections();
  const license = await licenses.findOne({ id });
  if (!license) throw notFound("license_not_found");
  return withoutMongoId(license);
}

export async function listLicenses({ product, region } = {}) {
  const { licenses } = await getCollections();
  const query = {};
  if (product) query.product = product;
  if (region) query.region = region;

  const results = await licenses.find(query, { sort: { createdAt: -1 } }).toArray();
  return results.map((license) => publicLicense(withoutMongoId(license)));
}

export async function getLicense({ id }) {
  return publicLicense(await findLicenseOrThrow(id));
}

export async function createLicense({ input, actor }) {
  const { licenses } = await getCollections();

  const data = sanitizeLicenseInput(input ?? {});
  requireLicenseFields(data);

  if (await licenses.findOne({ licenseKey: data.licenseKey })) throw conflict("license_key_exists");

  const timestamp = now();
  const license = {
    id: generateId("lic"),
    ...data,
    licenseKeyHash: hashLicenseKey(data.licenseKey),
    activations: [],
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: actor?.email ?? "system",
    updatedBy: actor?.email ?? "system",
  };

  await licenses.insertOne(license);
  await recordAudit(
    { action: "license.created", licenseId: license.id, licenseKey: license.licenseKey },
    actor,
  );

  return publicLicense(license);
}

export async function updateLicense({ id, input, actor }) {
  const { licenses } = await getCollections();
  const existing = await findLicenseOrThrow(id);
  const updates = sanitizeLicenseUpdates(input);

  // The edition decides the features; changing it re-derives them.
  if (updates.edition !== undefined) {
    updates.features = editionFeatures(updates.edition);
    updates.cloudBackupRetentionDays = env.backupRetentionDays;
  }

  // Turning perpetual on directly must clear the stale expiry.
  if (updates.perpetual === true && input.expiresAt === undefined) updates.expiresAt = null;

  if (updates.licenseKey && updates.licenseKey !== existing.licenseKey) {
    if (await licenses.findOne({ licenseKey: updates.licenseKey })) throw conflict("license_key_exists");
  }

  const nextLicense = {
    ...existing,
    ...updates,
    licenseKeyHash: updates.licenseKey ? hashLicenseKey(updates.licenseKey) : existing.licenseKeyHash,
    updatedAt: now(),
    updatedBy: actor?.email ?? "system",
  };
  requireLicenseFields(nextLicense);

  await licenses.replaceOne({ id }, nextLicense);
  await recordAudit(
    {
      action: "license.updated",
      licenseId: nextLicense.id,
      licenseKey: nextLicense.licenseKey,
      metadata: updates,
    },
    actor,
  );

  return publicLicense(nextLicense);
}

export async function resetLicenseDevices({ id, actor }) {
  const { licenses } = await getCollections();
  const license = await findLicenseOrThrow(id);

  const nextLicense = {
    ...license,
    activations: [],
    updatedAt: now(),
    updatedBy: actor?.email ?? "system",
  };

  await licenses.replaceOne({ id }, nextLicense);
  await recordAudit(
    { action: "device.reset", licenseId: nextLicense.id, licenseKey: nextLicense.licenseKey },
    actor,
  );

  return publicLicense(nextLicense);
}

export async function deleteLicense({ id, actor }) {
  const { licenses } = await getCollections();
  const license = await findLicenseOrThrow(id);

  await licenses.deleteOne({ id });
  await recordAudit(
    { action: "license.deleted", licenseId: license.id, licenseKey: license.licenseKey },
    actor,
  );
}
