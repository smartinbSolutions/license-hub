import { sign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { env } from "../config/env.js";

// The private key comes from LICENSE_PRIVATE_KEY, or from the key file while
// you still have one. The app verifies with the matching public key.
function loadPrivateKey() {
  if (env.privateKey) return env.privateKey;
  if (existsSync(env.privateKeyFile)) return readFileSync(env.privateKeyFile, "utf8");
  return null;
}

// Must stringify exactly what the app re-stringifies when it verifies.
export function signPayload(payload) {
  const privateKey = loadPrivateKey();
  if (!privateKey) return null;

  return sign("RSA-SHA256", Buffer.from(JSON.stringify(payload)), privateKey).toString("base64");
}
