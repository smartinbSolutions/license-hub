import { useParams, Link, useNavigate } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { EditionBadge } from "@/shared/components/edition-badge";
import { StatusBadge } from "@/shared/components/status-badge";
import { Button } from "@/shared/components/ui/button";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { copyToClipboard, shortHash } from "@/shared/lib/license-utils";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { subscribeToLicense, updateLicense } from "@/shared/services/license.service";
import { listAuditLogs } from "@/shared/services/activity.service";
import type { AuditLog, CloudBackup, License } from "@/shared/types";
import { listBackups } from "@/shared/services/backup.service";
import { BackupList } from "@/features/backups/components/backup-list";

export function LicenseDetailPage() {
  const { id } = useParams({ from: "/licenses/$id" });
  const navigate = useNavigate();
  const [license, setLicense] = useState<License | null>(null);
  const [events, setEvents] = useState<AuditLog[]>([]);
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return subscribeToLicense(
      id,
      (next) => {
        setLicense(next);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        toast.error(error.message);
      },
    );
  }, [id]);

  useEffect(() => {
    listAuditLogs(id)
      .then(setEvents)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load license events"),
      );
  }, [id]);

  function loadBackups() {
    listBackups(id)
      .then(setBackups)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load backups"),
      );
  }

  useEffect(loadBackups, [id]);

  if (!license) {
    return (
      <div className="text-center text-sm text-muted-foreground">
        {loading ? "Loading license..." : "License not found."}{" "}
        <Link to="/licenses" className="text-primary hover:underline">
          Back to licenses
        </Link>
      </div>
    );
  }

  async function removeDevice(hash: string) {
    if (!license) return;
    try {
      await updateLicense(license.id, {
        activations: license.activations.filter((a) => a.deviceHash !== hash),
      });
      toast.success("Device removed from license");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to remove device");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <button
            onClick={() => navigate({ to: "/licenses" })}
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All licenses
          </button>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-xl font-semibold tracking-tight">{license.licenseKey}</h1>
            <StatusBadge status={license.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {license.customerName} · {license.customerEmail}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            copyToClipboard(license.licenseKey);
            toast.success("License key copied");
          }}
          className="gap-1.5"
        >
          <Copy className="h-4 w-4" /> Copy key
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Edition</CardTitle>
          </CardHeader>
          <CardContent>
            <EditionBadge edition={license.edition} />
            <div className="text-xs text-muted-foreground">
              Issued {format(new Date(license.createdAt), "MMM d, yyyy")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Activation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold">
              {license.activations.length}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                of {license.maxDevices} {license.maxDevices === 1 ? "device" : "devices"} activated
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Activated devices</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {license.activations.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              No devices activated yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-6 py-2 font-medium">Device hash</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">App version</th>
                    <th className="px-3 py-2 font-medium">Activated</th>
                    <th className="px-6 py-2 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {license.activations.map((a) => (
                    <tr key={a.deviceHash} className="border-b border-border last:border-0">
                      <td className="px-6 py-2.5 font-mono text-[11px]" title={a.deviceHash}>
                        {shortHash(a.deviceHash)}
                      </td>
                      <td className="px-3 py-2.5">{a.deviceName}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{a.appVersion}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {format(new Date(a.activatedAt), "MMM d, yyyy")}
                      </td>
                      <td className="px-6 py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 text-destructive"
                          title="Free this device so the key can be activated on another one"
                          onClick={() => removeDevice(a.deviceHash)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {license.edition === "extra" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Cloud backups</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <BackupList backups={backups} onChanged={loadBackups} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {events.length === 0 && (
            <div className="text-sm text-muted-foreground">No events yet.</div>
          )}
          {events.map((e) => (
            <div key={e.id} className="flex items-start gap-3 text-sm">
              <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
              <div className="flex-1">
                <div className="font-medium">{e.action}</div>
                <div className="text-xs text-muted-foreground">
                  {e.adminEmail} · {format(new Date(e.createdAt), "PPpp")}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {license.notes && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Internal notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{license.notes}</CardContent>
        </Card>
      )}
    </div>
  );
}
