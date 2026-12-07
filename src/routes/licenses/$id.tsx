import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { LicenseDetailPage } from "@/features/licenses/pages/license-detail-page";

export const Route = createFileRoute("/licenses/$id")({
  component: () => (
    <DashboardLayout>
      <LicenseDetailPage />
    </DashboardLayout>
  ),
});
