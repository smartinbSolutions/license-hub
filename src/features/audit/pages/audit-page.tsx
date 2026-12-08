import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import type { ActivationAttempt, AuditLog, License } from "@/shared/types";
import { listActivationAttempts, listAuditLogs } from "@/shared/services/activity.service";
import { subscribeToLicenses } from "@/shared/services/license.service";
import { cn } from "@/shared/lib/utils";

type Kind = "activation" | "failed" | "change";

interface Entry {
  id: string;
  kind: Kind;
  at: string;
  text: string;
  customer?: string;
  licenseKey?: string;
  by?: string;
}

const FILTERS: { value: "all" | Kind; label: string }[] = [
  { value: "all", label: "All" },
  { value: "activation", label: "Activations" },
  { value: "failed", label: "Failed" },
  { value: "change", label: "Changes" },
];

const DOT: Record<Kind, string> = {
  activation: "bg-status-active",
  failed: "bg-status-revoked",
  change: "bg-primary",
};

const FAILURE_REASONS: Record<string, string> = {
  license_not_found: "license not found",
  license_not_active: "license is not active",
  license_not_started: "license has not started",
  license_expired: "license expired",
  device_limit_reached: "device limit reached",
  missing_fields: "missing data",
};

const PAGE_SIZE = 50;

// Turns the fields an admin changed into one plain sentence.
function describeChange(metadata: Record<string, unknown> | undefined) {
  if (!metadata) return "License updated";
  const parts: string[] = [];
  if (typeof metadata.edition === "string") {
    parts.push(`Edition changed to ${metadata.edition === "extra" ? "Extra" : "Essential"}`);
  }
  if (metadata.maxDevices !== undefined) parts.push(`Devices set to ${metadata.maxDevices}`);
  if (typeof metadata.status === "string") parts.push(`License set to ${metadata.status}`);
  if (metadata.activations !== undefined) parts.push("Device removed");
  if (
    metadata.customerName !== undefined ||
    metadata.customerEmail !== undefined ||
    metadata.notes !== undefined
  ) {
    parts.push("Customer details updated");
  }
  return parts.length > 0 ? parts.join(", ") : "License updated";
}

function describeAdminAction(log: AuditLog) {
  switch (log.action) {
    case "license.created":
      return "License created";
    case "license.deleted":
      return "License deleted";
    case "license.updated":
      return describeChange(log.metadata);
    case "device.reset":
      return "All devices reset";
    case "backup.deleted":
      return "Backup deleted";
    case "user.created":
      return `User added: ${log.metadata?.email ?? ""}`;
    case "user.password_reset":
      return `Password reset for ${log.metadata?.email ?? "a user"}`;
    case "user.deactivated":
      return `User deactivated: ${log.metadata?.email ?? ""}`;
    case "user.activated":
      return `User activated: ${log.metadata?.email ?? ""}`;
    case "user.deleted":
      return `User removed: ${log.metadata?.email ?? ""}`;
    default:
      return log.action;
  }
}

export function AuditPage() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [attempts, setAttempts] = useState<ActivationAttempt[]>([]);

  useEffect(() => {
    return subscribeToLicenses(setLicenses, (error) => toast.error(error.message));
  }, []);

  useEffect(() => {
    listAuditLogs()
      .then(setAuditLogs)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load activity"),
      );
    listActivationAttempts()
      .then(setAttempts)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Unable to load activity"),
      );
  }, []);

  const entries = useMemo(() => {
    const customers = new Map(licenses.map((l) => [l.licenseKey, l.customerName]));

    const fromAttempts: Entry[] = attempts.map((a) => {
      const customer = customers.get(a.licenseKey);
      return a.success
        ? {
            id: a.id,
            kind: "activation",
            at: a.createdAt,
            text: `Activated on ${a.deviceName || "a device"}`,
            customer,
            licenseKey: a.licenseKey,
          }
        : {
            id: a.id,
            kind: "failed",
            at: a.createdAt,
            text: `Could not activate: ${FAILURE_REASONS[a.failureReason ?? ""] ?? a.failureReason ?? "unknown reason"}`,
            customer,
            licenseKey: a.licenseKey || undefined,
          };
    });

    const fromAdmin: Entry[] = auditLogs.map((l) => ({
      id: l.id,
      kind: "change",
      at: l.createdAt,
      text: describeAdminAction(l),
      customer: l.licenseKey ? customers.get(l.licenseKey) : undefined,
      licenseKey: l.licenseKey,
      by: l.adminEmail,
    }));

    return [...fromAttempts, ...fromAdmin].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [licenses, auditLogs, attempts]);

  const filtered = useMemo(() => {
    const v = q.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter !== "all" && e.kind !== filter) return false;
      if (!v) return true;
      return (
        e.text.toLowerCase().includes(v) ||
        (e.customer ?? "").toLowerCase().includes(v) ||
        (e.licenseKey ?? "").toLowerCase().includes(v)
      );
    });
  }, [entries, filter, q]);

  const shown = filtered.slice(0, visible);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Activations, failed attempts and changes, newest first.
        </p>
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by customer or license key"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setVisible(PAGE_SIZE);
              }}
              className="pl-8"
            />
          </div>
          <div className="flex gap-1">
            {FILTERS.map((f) => (
              <Button
                key={f.value}
                size="sm"
                variant={filter === f.value ? "default" : "outline"}
                onClick={() => {
                  setFilter(f.value);
                  setVisible(PAGE_SIZE);
                }}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        {shown.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            Nothing to show.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((e) => (
              <li key={`${e.kind}-${e.id}`} className="flex items-start gap-3 px-4 py-3">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT[e.kind])} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm">
                    {e.customer && <span className="font-medium">{e.customer}: </span>}
                    <span className={e.kind === "failed" ? "text-status-revoked" : undefined}>
                      {e.text}
                    </span>
                  </div>
                  {e.licenseKey && (
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {e.licenseKey}
                    </div>
                  )}
                </div>
                <div
                  className="shrink-0 text-xs text-muted-foreground"
                  title={`${format(new Date(e.at), "PPpp")}${e.by ? ` by ${e.by}` : ""}`}
                >
                  {formatDistanceToNow(new Date(e.at), { addSuffix: true })}
                </div>
              </li>
            ))}
          </ul>
        )}
        {filtered.length > visible && (
          <div className="border-t border-border p-3 text-center">
            <Button variant="outline" size="sm" onClick={() => setVisible((n) => n + PAGE_SIZE)}>
              Show more ({filtered.length - visible} left)
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
