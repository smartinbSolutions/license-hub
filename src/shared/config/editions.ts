// Must match EDITIONS in the backend's config/editions.js.
// Extra unlocks every feature, including cloud backup; Essential gets none of them.
export const EDITIONS = ["essential", "extra"] as const;
export type Edition = (typeof EDITIONS)[number];

export const DEFAULT_EDITION: Edition = "essential";

export const EDITION_LABELS: Record<Edition, string> = {
  essential: "Essential",
  extra: "Extra",
};

export function normalizeEdition(value: unknown): Edition {
  return value === "extra" ? "extra" : DEFAULT_EDITION;
}
