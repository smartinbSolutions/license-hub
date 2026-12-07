import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import GlobalDeleteModal from "@/shared/components/ui/global-delete-modal";
import { Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { CloudBackup } from "@/shared/types";
import { deleteBackup, listBackups } from "@/shared/services/backup.service";
import { shortHash } from "@/shared/lib/license-utils";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BackupsPage() {
  const [q, setQ] = useState("");
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState<CloudBackup | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const rows = useMemo(() => {
    const v = q.trim().toLowerCase();
    if (!v) return backups;
    return backups.filter(
      (b) => b.licenseKey.toLowerCase().includes(v) || b.fileName.toLowerCase().includes(v),
    );
  }, [backups, q]);

  const totalBytes = useMemo(() => backups.reduce((sum, b) => sum + b.sizeBytes, 0), [backups]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteBackup(toDelete.id);
      toast.success("Backup deleted");
      setToDelete(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete backup");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cloud backups</h1>
        <p className="text-sm text-muted-foreground">
          {backups.length} backups, {formatSize(totalBytes)} stored. Shared by every product.
        </p>
      </div>

      <Card className="p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search by license key or file name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">License key</th>
                <th className="px-3 py-2.5 font-medium">Device</th>
                <th className="px-3 py-2.5 font-medium">File</th>
                <th className="px-3 py-2.5 font-medium">Size</th>
                <th className="px-3 py-2.5 font-medium">Uploaded</th>
                <th className="w-12 px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5 font-mono text-xs">{b.licenseKey}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">
                    {shortHash(b.deviceHash)}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">{b.fileName}</td>
                  <td className="px-3 py-2.5">{formatSize(b.sizeBytes)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {format(new Date(b.uploadedAt), "MMM d, yyyy HH:mm")}
                  </td>
                  <td className="px-3 py-2.5">
                    <Button variant="ghost" size="icon" onClick={() => setToDelete(b)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No backups yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <GlobalDeleteModal
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        onDelete={confirmDelete}
        loading={deleting}
        title="Delete backup"
        description="This permanently deletes the backup file. The customer can upload a new one tomorrow."
      />
    </div>
  );
}
