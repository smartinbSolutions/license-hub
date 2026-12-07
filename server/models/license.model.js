import { env } from "../config/env.js";
import { DEFAULT_EDITION, editionFeatures, normalizeEdition } from "../config/editions.js";
import { badRequest } from "../utils/errors.js";
import { generateLicenseKey } from "../utils/ids.js";

export const PRODUCTS = { POS: "pos", ERP: "erp" };
export const ERP_REGIONS = { SY: "sy", TR: "tr" };

// Fields an admin may change through the API.
const WRITABLE_FIELDS = [
  "licenseKey",
  "customerName",
  "customerEmail",
  "status",
  "edition",
  "maxDevices",
  "startsAt",
  "expiresAt",
  "perpetual",
  "notes",
  "activations",
  "product",
  "region",
  "modules",
];

export function publicLicense(license) {
  return { ...license, activations: license.activations ?? [] };
}

// Builds a new license document's fields from the form input.
// Licenses are lifetime and the edition decides the features.
export function sanitizeLicenseInput(input) {
  const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();

  // ERP licenses are paused for now; the fields stay so existing ones keep working.
  const product = String(input.product || PRODUCTS.POS).toLowerCase();
  const isErp = product === PRODUCTS.ERP;
  const region = isErp ? String(input.region || ERP_REGIONS.SY).toLowerCase() : null;
  const modules = isErp && Array.isArray(input.modules) ? input.modules : [];
  const edition = normalizeEdition(input.edition ?? DEFAULT_EDITION);

  return {
    product,
    region,
    modules,
    licenseKey: String(input.licenseKey || generateLicenseKey(isErp ? `ERP-${region.toUpperCase()}` : "POS"))
      .trim()
      .toUpperCase(),
    customerName: String(input.customerName || "").trim(),
    customerEmail: String(input.customerEmail || "").trim(),
    status: input.status || "active",
    edition,
    maxDevices: Math.max(1, Number(input.maxDevices || 1)),
    features: editionFeatures(edition),
    cloudBackupRetentionDays: env.backupRetentionDays,
    perpetual: true,
    startsAt: startsAt.toISOString(),
    expiresAt: null,
    notes: input.notes ? String(input.notes).trim() : "",
  };
}

export function requireLicenseFields(license) {
  if (!license.customerName || !license.customerEmail) {
    throw badRequest("Customer name and email are required");
  }
  if (!license.perpetual && !license.expiresAt) {
    throw badRequest("Expiry date is required unless the license is perpetual");
  }
  if (!license.licenseKey) {
    throw badRequest("A valid license key is required");
  }
  if (license.product === PRODUCTS.POS && !license.licenseKey.startsWith("POS-")) {
    throw badRequest("POS licenses must start with POS-");
  }
  if (license.product === PRODUCTS.ERP && !/^ERP-(TR|SY)-/.test(license.licenseKey)) {
    throw badRequest("ERP licenses must start with ERP-TR- or ERP-SY-");
  }
  if (license.product === PRODUCTS.ERP && !license.region) {
    throw badRequest("ERP licenses require a region");
  }
  if (!Number.isFinite(license.maxDevices) || license.maxDevices < 1) {
    throw badRequest("Max devices must be at least 1");
  }
  if (
    !license.perpetual &&
    new Date(license.expiresAt).getTime() <= new Date(license.startsAt).getTime()
  ) {
    throw badRequest("Expiry date must be after start date");
  }
}

// Keeps only writable fields from an update request and cleans their values.
export function sanitizeLicenseUpdates(input) {
  const updates = Object.fromEntries(
    Object.entries(input ?? {}).filter(([key]) => WRITABLE_FIELDS.includes(key)),
  );

  if (updates.licenseKey) updates.licenseKey = String(updates.licenseKey).trim().toUpperCase();
  if (updates.startsAt) updates.startsAt = new Date(updates.startsAt).toISOString();
  if (updates.expiresAt !== undefined) {
    updates.expiresAt = updates.expiresAt ? new Date(updates.expiresAt).toISOString() : null;
  }
  if (updates.perpetual !== undefined) updates.perpetual = Boolean(updates.perpetual);
  if (updates.edition !== undefined) updates.edition = normalizeEdition(updates.edition);
  if (updates.maxDevices) updates.maxDevices = Math.max(1, Number(updates.maxDevices));
  if (updates.product) updates.product = String(updates.product).toLowerCase();
  if (updates.region) updates.region = String(updates.region).toLowerCase();
  if (updates.modules && !Array.isArray(updates.modules)) updates.modules = [];

  return updates;
}
