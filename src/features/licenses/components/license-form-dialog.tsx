import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Button } from "@/shared/components/ui/button";
import { EDITIONS, EDITION_LABELS, DEFAULT_EDITION, type Edition } from "@/shared/config/editions";
import { cn } from "@/shared/lib/utils";
import { Copy, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard, generateLicenseKey } from "@/shared/lib/license-utils";
import type { License } from "@/shared/types";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  // Set when editing an issued license: only the customer details can change.
  initial?: License | null;
  onSubmit: (data: Partial<License>) => Promise<void> | void;
}

export function LicenseFormDialog({ open, onOpenChange, initial, onSubmit }: Props) {
  const isEdit = !!initial;
  const [licenseKey, setLicenseKey] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [edition, setEdition] = useState<Edition>(DEFAULT_EDITION);
  const [maxDevices, setMaxDevices] = useState(1);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLicenseKey(initial?.licenseKey ?? generateLicenseKey());
    setCustomerName(initial?.customerName ?? "");
    setCustomerEmail(initial?.customerEmail ?? "");
    setEdition(initial?.edition ?? DEFAULT_EDITION);
    setMaxDevices(initial?.maxDevices ?? 1);
    setNotes(initial?.notes ?? "");
  }, [initial, open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    if (!customerName.trim() || !customerEmail.trim()) {
      toast.error("Customer name and email are required");
      return;
    }

    if (!Number.isInteger(maxDevices) || maxDevices < 1) {
      toast.error("Devices must be at least 1");
      return;
    }

    setSaving(true);
    try {
      // The edition decides the features on the server; licenses are lifetime.
      await onSubmit(
        isEdit
          ? {
              customerName: customerName.trim(),
              customerEmail: customerEmail.trim(),
              maxDevices,
              notes: notes.trim(),
            }
          : {
              licenseKey: licenseKey.trim().toUpperCase(),
              customerName: customerName.trim(),
              customerEmail: customerEmail.trim(),
              edition,
              maxDevices,
              notes: notes.trim(),
            },
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit license" : "Create license"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the customer and how many devices the key can be used on. To move the license to another edition, use Change edition."
              : "Issue a license for one customer. Choose the edition the customer bought."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="key">License key</Label>
            <div className="flex gap-2">
              <Input
                id="key"
                value={licenseKey}
                readOnly={isEdit}
                onChange={(e) => setLicenseKey(e.target.value)}
                className="font-mono text-xs"
              />
              {!isEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setLicenseKey(generateLicenseKey())}
                  title="Regenerate"
                >
                  <Wand2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  copyToClipboard(licenseKey);
                  toast.success("License key copied");
                }}
                title="Copy"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cn">Customer name</Label>
              <Input
                id="cn"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ce">Customer email</Label>
              <Input
                id="ce"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {!isEdit && (
            <div className="space-y-1.5">
              <Label>Edition</Label>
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
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="md">Devices</Label>
            <Input
              id="md"
              type="number"
              min={1}
              value={maxDevices}
              onChange={(e) => setMaxDevices(Number(e.target.value))}
              className="w-28"
            />
            <p className="text-xs text-muted-foreground">
              How many computers can activate this key. Default is 1.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Internal notes</Label>
            <Textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Visible only to admins"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Save changes" : "Create license"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
