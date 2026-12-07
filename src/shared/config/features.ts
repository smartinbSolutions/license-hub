// src/lib/license-features.ts
// Must match FEATURES in the backend's model/license.js — kept in sync by hand.
export const FEATURES = {
  CLOUD_BACKUP: "cloud_backup",
};

export const FEATURE_LABELS: Record<string, string> = {
  cloud_backup: "Cloud Backup",
};
