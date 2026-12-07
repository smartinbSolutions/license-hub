import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/shared/components/layout/dashboard-layout";
import { AuditPage } from "@/features/audit/pages/audit-page";

export const Route = createFileRoute("/audit")({
  component: () => (
    <DashboardLayout>
      <AuditPage />
    </DashboardLayout>
  ),
});
