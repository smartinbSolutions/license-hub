import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { KeyRound, CheckCircle2, Monitor, PackageOpen, Layers, HardDrive } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { ActivationAttempt, CloudBackup, License } from "@/shared/types";
import { subscribeToLicenses } from "@/shared/services/license.service";
import { listActivationAttempts } from "@/shared/services/activity.service";
import { listBackups } from "@/shared/services/backup.service";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OverviewPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [attempts, setAttempts] = useState<ActivationAttempt[]>([]);
  const [backups, setBackups] = useState<CloudBackup[]>([]);

  useEffect(() => {
    return subscribeToLicenses(setLicenses, (error) => toast.error(error.message));
  }, []);

  useEffect(() => {
    listActivationAttempts()
      .then(setAttempts)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load activations"),
      );
    listBackups()
      .then(setBackups)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load backups"),
      );
  }, []);

  const stats = useMemo(() => {
    const extra = licenses.filter((l) => l.edition === "extra").length;
    return {
      total: licenses.length,
      active: licenses.filter((l) => l.status === "active").length,
      devices: licenses.reduce((sum, l) => sum + l.activations.length, 0),
      unused: licenses.filter((l) => l.activations.length === 0).length,
      extra,
      essential: licenses.length - extra,
    };
  }, [licenses]);

  const recent = useMemo(
    () =>
      licenses
        .flatMap((l) =>
          l.activations.map((a) => ({ ...a, customer: l.customerName, key: l.licenseKey })),
        )
        .sort((a, b) => +new Date(b.activatedAt) - +new Date(a.activatedAt))
        .slice(0, 5),
    [licenses],
  );

  const failed = useMemo(
    () =>
      attempts
        .filter((a) => !a.success)
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 5),
    [attempts],
  );

  const backupBytes = backups.reduce((sum, b) => sum + b.sizeBytes, 0);

  const cards = [
    { label: "Total licenses", value: stats.total, icon: KeyRound },
    { label: "Active licenses", value: stats.active, icon: CheckCircle2 },
    { label: "Activated devices", value: stats.devices, icon: Monitor },
    { label: "Not yet activated", value: stats.unused, icon: PackageOpen },
    {
      label: "Essential / Extra",
      value: `${stats.essential} / ${stats.extra}`,
      icon: Layers,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">Licenses, devices and backups at a glance.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="gap-2 py-4">
              <CardContent className="px-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">{c.label}</span>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight">{c.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Recently activated devices</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-6 py-2 font-medium">Customer</th>
                    <th className="px-3 py-2 font-medium">Device</th>
                    <th className="px-6 py-2 text-right font-medium">Activated</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.deviceHash} className="border-b border-border last:border-0">
                      <td className="px-6 py-2.5 font-medium">{r.customer}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{r.deviceName}</td>
                      <td className="px-6 py-2.5 text-right text-muted-foreground">
                        {formatDistanceToNow(new Date(r.activatedAt), { addSuffix: true })}
                      </td>
                    </tr>
                  ))}
                  {recent.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">
                        No activations yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Failed activations</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-6 py-2 font-medium">License key</th>
                    <th className="px-3 py-2 font-medium">Reason</th>
                    <th className="px-6 py-2 text-right font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {failed.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-0">
                      <td className="px-6 py-2.5 font-mono text-[11px]">{a.licenseKey || "-"}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {a.failureReason ?? "unknown"}
                      </td>
                      <td className="px-6 py-2.5 text-right text-muted-foreground">
                        {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
                      </td>
                    </tr>
                  ))}
                  {failed.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">
                        No failed activations.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Link to="/backups" className="block">
        <Card className="transition-colors hover:bg-muted/40">
          <CardContent className="flex items-center gap-3 py-4">
            <HardDrive className="h-5 w-5 text-muted-foreground" />
            <div>
              <div className="text-sm font-medium">Cloud backups</div>
              <div className="text-xs text-muted-foreground">
                {backups.length} backups, {formatSize(backupBytes)} stored
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}
