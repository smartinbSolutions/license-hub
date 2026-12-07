import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { LicensesPage } from "@/features/licenses/pages/licenses-page";

export const Route = createFileRoute("/licenses/")({
  component: () => (
    <DashboardLayout>
      <LicensesPage />
    </DashboardLayout>
  ),
});
