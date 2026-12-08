import { apiRequest } from "@/shared/api/api-client";
import { API_BASE_URL } from "@/shared/api/api-config";
import { getStoredAdminToken } from "@/shared/auth/auth-context";
import type { CloudBackup } from "@/shared/types";

export async function listBackups(licenseId?: string) {
  const query = licenseId ? `?licenseId=${encodeURIComponent(licenseId)}` : "";
  const { backups } = await apiRequest<{ backups: CloudBackup[] }>(`/api/admin/backups${query}`);
  return backups;
}

export async function deleteBackup(id: string) {
  await apiRequest<void>(`/api/admin/backups/${id}`, { method: "DELETE" });
}

// The download needs the admin token, so it cannot be a plain link.
export async function downloadBackup(id: string) {
  const response = await fetch(`${API_BASE_URL}/api/admin/backups/${id}/download`, {
    headers: { Authorization: `Bearer ${getStoredAdminToken()}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `Download failed with ${response.status}`);
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plain = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  const fileName = encoded ? decodeURIComponent(encoded) : (plain ?? "backup.db");

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
