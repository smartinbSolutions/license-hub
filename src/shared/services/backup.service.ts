import { apiRequest } from "@/shared/api/api-client";
import type { CloudBackup } from "@/shared/types";

export async function listBackups() {
  const { backups } = await apiRequest<{ backups: CloudBackup[] }>("/api/admin/backups");
  return backups;
}

export async function deleteBackup(id: string) {
  await apiRequest<void>(`/api/admin/backups/${id}`, { method: "DELETE" });
}
