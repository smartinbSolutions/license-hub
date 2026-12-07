import { MongoClient } from "mongodb";
import { env } from "../config/env.js";

let clientPromise;

function getClient() {
  if (!clientPromise) {
    clientPromise = new MongoClient(env.mongoUri).connect();
  }
  return clientPromise;
}

export async function getDb() {
  return (await getClient()).db(env.mongoDbName);
}

export async function getCollections() {
  const db = await getDb();

  return {
    licenses: db.collection("licenses"),
    auditLogs: db.collection("auditLogs"),
    activationAttempts: db.collection("activationAttempts"),
    adminUsers: db.collection("adminUsers"),
    adminSessions: db.collection("adminSessions"),
    adminPasswordResets: db.collection("adminPasswordResets"),
    cloudBackups: db.collection("cloudBackups"),
  };
}

export async function ensureIndexes() {
  const c = await getCollections();

  await Promise.all([
    c.licenses.createIndex({ id: 1 }, { unique: true }),
    c.licenses.createIndex({ licenseKey: 1 }, { unique: true }),
    c.licenses.createIndex({ createdAt: -1 }),
    c.auditLogs.createIndex({ createdAt: -1 }),
    c.activationAttempts.createIndex({ createdAt: -1 }),
    c.adminUsers.createIndex({ id: 1 }, { unique: true }),
    c.adminUsers.createIndex({ email: 1 }, { unique: true }),
    c.adminSessions.createIndex({ token: 1 }, { unique: true }),
    c.adminSessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.adminPasswordResets.createIndex({ token: 1 }, { unique: true }),
    c.adminPasswordResets.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.cloudBackups.createIndex({ id: 1 }, { unique: true }),
    c.cloudBackups.createIndex({ licenseKey: 1, deviceHash: 1, uploadedAt: -1 }),
  ]);
}
