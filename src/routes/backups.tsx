import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { BackupsPage } from "@/features/backups/pages/backups-page";

export const Route = createFileRoute("/backups")({
  component: () => (
    <DashboardLayout>
      <BackupsPage />
    </DashboardLayout>
  ),
});
