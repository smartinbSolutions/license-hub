import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { OverviewPage } from "@/features/overview/pages/overview-page";

export const Route = createFileRoute("/")({
  component: () => (
    <DashboardLayout>
      <OverviewPage />
    </DashboardLayout>
  ),
});
