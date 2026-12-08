import { apiRequest } from "@/shared/api/api-client";

export interface DashboardUser {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  mustChangePassword: boolean;
  disabled: boolean;
}

export async function listUsers() {
  const { users } = await apiRequest<{ users: DashboardUser[] }>("/api/admin/users");
  return users;
}

// The temporary password is returned once; it cannot be read again.
export function createUser(data: { name: string; email: string }) {
  return apiRequest<{ user: DashboardUser; temporaryPassword: string }>("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function resetUserPassword(id: string) {
  return apiRequest<{ temporaryPassword: string }>(`/api/admin/users/${id}/reset-password`, {
    method: "POST",
  });
}

export async function deleteUser(id: string) {
  await apiRequest<void>(`/api/admin/users/${id}`, { method: "DELETE" });
}

export async function setUserActive(id: string, active: boolean) {
  await apiRequest<void>(`/api/admin/users/${id}/active`, {
    method: "POST",
    body: JSON.stringify({ active }),
  });
}
