import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { SettingsPage } from "@/features/settings/pages/settings-page";

export const Route = createFileRoute("/settings")({
  component: () => (
    <DashboardLayout>
      <SettingsPage />
    </DashboardLayout>
  ),
});
