import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { License, LicenseStatus } from "@/shared/types";
import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { EditionBadge } from "@/shared/components/edition-badge";
import { StatusBadge } from "@/shared/components/status-badge";
import type { Edition } from "@/shared/config/editions";
import {
  Copy,
  MoreHorizontal,
  Plus,
  Pencil,
  Trash2,
  Power,
  RotateCcw,
  Eye,
  Search,
  KeyRound,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard } from "@/shared/lib/license-utils";
import { LicenseFormDialog } from "@/features/licenses/components/license-form-dialog";
import { ChangeEditionDialog } from "@/features/licenses/components/change-edition-dialog";
import { format } from "date-fns";
import {
  createLicense,
  deleteLicense,
  resetLicenseDevices,
  subscribeToLicenses,
  updateLicense,
} from "@/shared/services/license.service";

export function LicensesPage() {
  const navigate = useNavigate();
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [editionFilter, setEditionFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<License | null>(null);
  const [editionTarget, setEditionTarget] = useState<License | null>(null);
  const [confirm, setConfirm] = useState<{
    id: string;
    action: "delete" | "reset";
  } | null>(null);

  function showWriteError(error: unknown) {
    toast.error(error instanceof Error ? error.message : "Unable to save license");
  }

  useEffect(() => {
    return subscribeToLicenses(
      (next) => {
        setLicenses(next);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        toast.error(error.message);
      },
    );
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return licenses.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (editionFilter !== "all" && l.edition !== editionFilter) return false;
      if (!q) return true;
      return (
        l.licenseKey.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerEmail.toLowerCase().includes(q) ||
        l.activations.some(
          (a) => a.deviceHash.toLowerCase().includes(q) || a.deviceName.toLowerCase().includes(q),
        )
      );
    });
  }, [licenses, search, statusFilter, editionFilter]);

  const paged = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(l: License) {
    setEditing(l);
    setFormOpen(true);
  }

  async function handleSubmit(data: Partial<License>) {
    try {
      if (editing) {
        await updateLicense(editing.id, data);
        toast.success("License updated");
      } else {
        await createLicense(data);
        toast.success("License created");
      }
      setFormOpen(false);
    } catch (error) {
      showWriteError(error);
    }
  }

  async function handleChangeEdition(edition: Edition) {
    if (!editionTarget) return;
    try {
      await updateLicense(editionTarget.id, { edition });
      toast.success("Edition changed. The customer must enter the key again to receive it.");
      setEditionTarget(null);
    } catch (error) {
      showWriteError(error);
    }
  }

  async function toggleStatus(l: License) {
    const next: LicenseStatus = l.status === "active" ? "inactive" : "active";
    try {
      await updateLicense(l.id, { status: next });
      toast.success(`License ${next === "active" ? "activated" : "deactivated"}`);
    } catch (error) {
      showWriteError(error);
    }
  }

  async function performConfirm() {
    if (!confirm) return;
    try {
      if (confirm.action === "delete") {
        await deleteLicense(confirm.id);
        toast.success("License deleted");
      } else if (confirm.action === "reset") {
        await resetLicenseDevices(confirm.id);
        toast.success("Devices reset");
      }
      setConfirm(null);
    } catch (error) {
      showWriteError(error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Licenses</h1>
          <p className="text-sm text-muted-foreground">Issue and manage license keys.</p>
        </div>
        <Button onClick={openCreate} className="gap-1.5">
          <Plus className="h-4 w-4" /> Create license
        </Button>
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by key, customer, email or device name"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="pl-8"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="revoked">Revoked</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={editionFilter}
            onValueChange={(v) => {
              setEditionFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Edition" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All editions</SelectItem>
              <SelectItem value="essential">Essential</SelectItem>
              <SelectItem value="extra">Extra</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">License key</th>
                <th className="px-3 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Edition</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Devices</th>
                <th className="w-12 px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-16 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-muted-foreground">
                      <KeyRound className="h-8 w-8" />
                      <div className="text-sm font-medium text-foreground">
                        {loading ? "Loading licenses..." : "No licenses"}
                      </div>
                      <p className="text-xs">Adjust filters or create a license to get started.</p>
                    </div>
                  </td>
                </tr>
              )}
              {paged.map((l) => {
                return (
                  <tr key={l.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            navigate({ to: "/licenses/$id", params: { id: l.id } as never })
                          }
                          className="font-mono text-[11px] text-foreground hover:text-primary"
                        >
                          {l.licenseKey}
                        </button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground"
                          title="Copy key"
                          onClick={() => {
                            copyToClipboard(l.licenseKey);
                            toast.success("License key copied");
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium leading-tight">{l.customerName}</div>
                      <div className="text-[11px] text-muted-foreground">{l.customerEmail}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <EditionBadge edition={l.edition} />
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={l.status} />
                    </td>
                    <td
                      className="px-3 py-2.5"
                      title={l.activations.map((a) => a.deviceName).join(", ") || "No devices yet"}
                    >
                      <span className="font-medium">{l.activations.length}</span>
                      <span className="text-muted-foreground"> / {l.maxDevices}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() =>
                              navigate({ to: "/licenses/$id", params: { id: l.id } as never })
                            }
                          >
                            <Eye className="mr-2 h-4 w-4" /> View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(l)}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditionTarget(l)}>
                            <Layers className="mr-2 h-4 w-4" /> Change edition
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => toggleStatus(l)}>
                            <Power className="mr-2 h-4 w-4" />
                            {l.status === "active" ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setConfirm({ id: l.id, action: "reset" })}
                          >
                            <RotateCcw className="mr-2 h-4 w-4" /> Reset devices
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setConfirm({ id: l.id, action: "delete" })}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
          <div>
            {filtered.length} {filtered.length === 1 ? "license" : "licenses"}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </Button>
            <span>
              Page {page + 1} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <LicenseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        onSubmit={handleSubmit}
      />

      <ChangeEditionDialog
        license={editionTarget}
        onOpenChange={(open) => !open && setEditionTarget(null)}
        onSubmit={handleChangeEdition}
      />

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.action === "delete" && "Delete license?"}
              {confirm?.action === "reset" && "Reset all devices?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.action === "delete" &&
                "This permanently removes the license record. Devices that are already activated keep working."}
              {confirm?.action === "reset" &&
                "This frees every device slot so the license can be activated on new devices. Devices that are already activated keep working."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={performConfirm}
              className={
                confirm?.action === "delete" ? "bg-destructive hover:bg-destructive/90" : ""
              }
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
