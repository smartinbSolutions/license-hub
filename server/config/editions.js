// The two editions a license can have. Keep in step with the NoonPOS app
// (src/main/license/features.js): "extra" unlocks everything, including
// features added later; "essential" gets none of the extra features.
export const EDITIONS = ["essential", "extra"];
export const DEFAULT_EDITION = "essential";

// Features the server itself enforces (the rest are enforced inside the app).
export const FEATURES = {
  CLOUD_BACKUP: "cloud_backup",
};

export function normalizeEdition(value) {
  const edition = String(value ?? "").toLowerCase();
  return EDITIONS.includes(edition) ? edition : DEFAULT_EDITION;
}

// The edition alone decides: Extra has every feature, Essential has none.
export function licenseHasFeature(license, _feature) {
  return license?.edition === "extra";
}

export function editionFeatures(edition) {
  return edition === "extra" ? Object.values(FEATURES) : [];
}
