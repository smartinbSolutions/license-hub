import type { Edition } from "@/shared/config/editions";

export type LicenseStatus = "active" | "inactive" | "expired" | "revoked";

export interface Activation {
  deviceHash: string;
  deviceName: string;
  appVersion: string;
  activatedAt: string;
  lastSeenAt?: string;
}

export interface License {
  id: string;
  licenseKey: string;
  customerName: string;
  customerEmail: string;
  status: LicenseStatus;
  edition: Edition;
  maxDevices: number;
  startsAt: string;
  perpetual: boolean;
  expiresAt: string | null;
  notes?: string;
  activations: Activation[];
  features: string[];
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  adminUid: string;
  adminEmail: string;
  licenseId?: string;
  licenseKey?: string;
  deviceHash?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface ActivationAttempt {
  id: string;
  licenseKey: string;
  deviceHash: string;
  deviceName: string;
  appVersion: string;
  success: boolean;
  failureReason?: string;
  createdAt: string;
  ipAddress?: string;
}

export interface CloudBackup {
  id: string;
  licenseId: string;
  licenseKey: string;
  product: string;
  deviceHash: string;
  deviceName: string;
  customerName: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}
