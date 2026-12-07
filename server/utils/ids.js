import { createHash, randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const now = () => new Date().toISOString();

export const generateId = (prefix) => `${prefix}_${randomBytes(8).toString("hex")}`;

// POS-XXXXX-XXXXX-XXXXX-XXXXX
export function generateLicenseKey(prefix = "POS") {
  const bytes = randomBytes(20);
  const groups = [];

  for (let group = 0; group < 4; group += 1) {
    let text = "";
    for (let char = 0; char < 5; char += 1) {
      text += ALPHABET[bytes[group * 5 + char] % ALPHABET.length];
    }
    groups.push(text);
  }

  return `${prefix}-${groups.join("-")}`;
}

export const hashLicenseKey = (licenseKey) =>
  createHash("sha256").update(licenseKey.toUpperCase()).digest("hex");
