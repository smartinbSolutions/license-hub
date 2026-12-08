import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { ChevronRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import type { CloudBackup } from "@/shared/types";
import { listBackups } from "@/shared/services/backup.service";
import { cn } from "@/shared/lib/utils";
import { BackupList, formatSize } from "@/features/backups/components/backup-list";

interface Group {
  licenseId: string;
  licenseKey: string;
  customerName: string;
  backups: CloudBackup[];
  totalBytes: number;
  lastAt: string;
}

export function BackupsPage() {
  const [q, setQ] = useState("");
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  async function load() {
    try {
      setBackups(await listBackups());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load backups");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // One group per customer; backups arrive newest first.
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const b of backups) {
      const g = map.get(b.licenseId) ?? {
        licenseId: b.licenseId,
        licenseKey: b.licenseKey,
        customerName: b.customerName,
        backups: [],
        totalBytes: 0,
        lastAt: b.uploadedAt,
      };
      g.backups.push(b);
      g.totalBytes += b.sizeBytes;
      map.set(b.licenseId, g);
    }
    return [...map.values()].sort((a, b) => +new Date(b.lastAt) - +new Date(a.lastAt));
  }, [backups]);

  const rows = useMemo(() => {
    const v = q.trim().toLowerCase();
    if (!v) return groups;
    return groups.filter(
      (g) =>
        g.customerName.toLowerCase().includes(v) ||
        g.licenseKey.toLowerCase().includes(v) ||
        g.backups.some((b) => b.deviceName.toLowerCase().includes(v)),
    );
  }, [groups, q]);

  const totalBytes = useMemo(() => backups.reduce((sum, b) => sum + b.sizeBytes, 0), [backups]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cloud backups</h1>
        <p className="text-sm text-muted-foreground">
          {groups.length} customers, {backups.length} backups, {formatSize(totalBytes)} stored.
        </p>
      </div>

      <Card className="p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search by customer, license key or computer name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        {rows.map((g) => {
          const expanded = open === g.licenseId;
          return (
            <div key={g.licenseId} className="border-b border-border last:border-0">
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : g.licenseId)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40"
              >
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                    expanded && "rotate-90",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{g.customerName || "Unknown customer"}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{g.licenseKey}</div>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <div>
                    {g.backups.length} backups, {formatSize(g.totalBytes)}
                  </div>
                  <div>Last {formatDistanceToNow(new Date(g.lastAt), { addSuffix: true })}</div>
                </div>
              </button>
              {expanded && (
                <div className="border-t border-border bg-muted/20">
                  <BackupList backups={g.backups} onChanged={load} />
                </div>
              )}
            </div>
          );
        })}
        {!loading && rows.length === 0 && (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            No backups yet.
          </div>
        )}
      </Card>
    </div>
  );
}
