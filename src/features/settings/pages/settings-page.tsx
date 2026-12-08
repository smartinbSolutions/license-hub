import { UsersCard } from "@/features/settings/components/users-card";

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Dashboard users and their access.</p>
      </div>

      <UsersCard />
    </div>
  );
}
