import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = dirname(dirname(fileURLToPath(import.meta.url)));
const rootDir = dirname(serverDir);

// Reads KEY=VALUE lines from <project>/.env. Real environment variables win.
function loadDotEnv() {
  const file = join(rootDir, ".env");
  if (!existsSync(file)) return;

  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || line.trim().startsWith("#")) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

loadDotEnv();

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

// Every setting the server reads lives here, nowhere else.
export const env = {
  port: Number(process.env.PORT ?? 8787),

  mongoUri: required("MONGODB_URI"),
  mongoDbName: process.env.MONGODB_DB_NAME ?? "posLicense",

  // First admin account, created once when there are no admins.
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,

  // PEM text (use \n for line breaks) or a file; the variable wins.
  privateKey: process.env.LICENSE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  privateKeyFile: join(serverDir, "keys", "private.pem"),

  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
    : true,

  backupRetentionDays: Number(process.env.BACKUP_RETENTION_DAYS ?? 30),
  backupDir: process.env.BACKUP_STORAGE_DIR || join(rootDir, "storage", "backups"),
  backupMaxBytesPerLicense: Number(process.env.BACKUP_MAX_BYTES_PER_LICENSE ?? 2 * 1024 ** 3),
  backupMaxFileBytes: Number(process.env.BACKUP_MAX_FILE_BYTES ?? 200 * 1024 ** 2),
};
