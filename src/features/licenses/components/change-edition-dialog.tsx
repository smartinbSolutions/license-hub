import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { EDITIONS, EDITION_LABELS, DEFAULT_EDITION, type Edition } from "@/shared/config/editions";
import { cn } from "@/shared/lib/utils";
import type { License } from "@/shared/types";

interface Props {
  license: License | null;
  onOpenChange: (v: boolean) => void;
  onSubmit: (edition: Edition) => Promise<void> | void;
}

// Moves an issued license to another edition (for example Essential to Extra).
// The device keeps its old license until the customer enters the key again.
export function ChangeEditionDialog({ license, onOpenChange, onSubmit }: Props) {
  const [edition, setEdition] = useState<Edition>(DEFAULT_EDITION);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEdition(license?.edition ?? DEFAULT_EDITION);
  }, [license]);

  async function submit() {
    setSaving(true);
    try {
      await onSubmit(edition);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!license} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change edition</DialogTitle>
          <DialogDescription>{license?.customerName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {EDITIONS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setEdition(value)}
                className={cn(
                  "rounded-lg border p-3 text-left text-sm font-medium transition-colors",
                  edition === value
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/40",
                )}
              >
                {EDITION_LABELS[value]}
              </button>
            ))}
          </div>
          <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
            The change takes effect when the customer enters the license key again in the app.
            Until then their device keeps the old edition.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving || edition === license?.edition}>
            {saving ? "Saving..." : "Change edition"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
