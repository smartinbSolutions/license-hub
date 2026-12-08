import { Button } from "@/shared/components/ui/button";
import GlobalDeleteModal from "@/shared/components/ui/global-delete-modal";
import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { CloudBackup } from "@/shared/types";
import { deleteBackup, downloadBackup } from "@/shared/services/backup.service";
import { shortHash } from "@/shared/lib/license-utils";

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// One customer's backups, newest first, with download and delete.
export function BackupList({
  backups,
  onChanged,
}: {
  backups: CloudBackup[];
  onChanged: () => void;
}) {
  const [toDelete, setToDelete] = useState<CloudBackup | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  async function download(b: CloudBackup) {
    setDownloading(b.id);
    try {
      await downloadBackup(b.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download backup");
    } finally {
      setDownloading(null);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteBackup(toDelete.id);
      toast.success("Backup deleted");
      setToDelete(null);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete backup");
    } finally {
      setDeleting(false);
    }
  }

  if (backups.length === 0) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">No backups yet.</div>;
  }

  return (
    <>
      <table className="w-full text-sm">
        <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-3 py-2 font-medium">Computer</th>
            <th className="px-3 py-2 font-medium">Size</th>
            <th className="w-24 px-3 py-2"></th>
          </tr>
        </thead>
        <tbody>
          {backups.map((b) => (
            <tr key={b.id} className="border-t border-border">
              <td className="px-4 py-2">{format(new Date(b.uploadedAt), "MMM d, yyyy HH:mm")}</td>
              <td className="px-3 py-2">
                {b.deviceName || (
                  <span className="font-mono text-xs">{shortHash(b.deviceHash)}</span>
                )}
              </td>
              <td className="px-3 py-2 text-muted-foreground">{formatSize(b.sizeBytes)}</td>
              <td className="px-3 py-2">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Download"
                    disabled={downloading === b.id}
                    onClick={() => download(b)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Delete" onClick={() => setToDelete(b)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <GlobalDeleteModal
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        onDelete={confirmDelete}
        loading={deleting}
        title="Delete backup"
        description="This permanently deletes the backup file. The customer can upload a new one tomorrow."
      />
    </>
  );
}
