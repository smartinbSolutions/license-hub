import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Copy, KeyRound, Loader2, MoreHorizontal, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/shared/auth/auth-context";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import GlobalDeleteModal from "@/shared/components/ui/global-delete-modal";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { copyToClipboard } from "@/shared/lib/license-utils";
import {
  createUser,
  deleteUser,
  listUsers,
  resetUserPassword,
  setUserActive,
  type DashboardUser,
} from "@/shared/services/user.service";

interface Issued {
  email: string;
  password: string;
}

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export function UsersCard() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<DashboardUser[]>([]);
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [toReset, setToReset] = useState<DashboardUser | null>(null);
  const [toRemove, setToRemove] = useState<DashboardUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function load() {
    try {
      setUsers(await listUsers());
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error, "Unable to load users"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function add(name: string, email: string) {
    const result = await createUser({ name, email });
    setAdding(false);
    setIssued({ email: result.user.email, password: result.temporaryPassword });
    await load();
  }

  async function reset() {
    if (!toReset) return;
    setBusy(true);
    try {
      const result = await resetUserPassword(toReset.id);
      setIssued({ email: toReset.email, password: result.temporaryPassword });
      setToReset(null);
      await load();
    } catch (error) {
      toast.error(errorText(error, "Unable to reset password"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(u: DashboardUser) {
    try {
      await setUserActive(u.id, u.disabled);
      toast.success(u.disabled ? "User activated" : "User deactivated");
      await load();
    } catch (error) {
      toast.error(errorText(error, "Unable to update user"));
    }
  }

  async function remove() {
    if (!toRemove) return;
    setBusy(true);
    try {
      await deleteUser(toRemove.id);
      toast.success("User removed");
      setToRemove(null);
      await load();
    } catch (error) {
      toast.error(errorText(error, "Unable to remove user"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base">Users</CardTitle>
          <p className="text-sm text-muted-foreground">
            People who can sign in to this dashboard. Everyone has full access.
          </p>
        </div>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Add user
        </Button>
      </CardHeader>
      <CardContent className="px-0">
        <table className="w-full text-sm">
          <thead className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-6 py-2 font-medium">User</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Added</th>
              <th className="w-24 px-6 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-sm text-muted-foreground">
                  {loading ? (
                    "Loading users..."
                  ) : loadError ? (
                    <span className="text-destructive">
                      {loadError}. Restart the API server and reload this page.
                    </span>
                  ) : (
                    "No users."
                  )}
                </td>
              </tr>
            )}
            {users.map((u) => {
              const isMe = u.id === me?.id;
              return (
                <tr key={u.id} className="border-b border-border last:border-0">
                  <td className="px-6 py-2.5">
                    <div className="font-medium">
                      {u.name}
                      {isMe && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">You</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {u.disabled
                      ? "Deactivated"
                      : u.mustChangePassword
                        ? "Temporary password"
                        : "Active"}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {format(new Date(u.createdAt), "MMM d, yyyy")}
                  </td>
                  <td className="px-6 py-2.5">
                    <div className="flex justify-end">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {isMe ? (
                            <DropdownMenuItem onClick={() => setChanging(true)}>
                              <KeyRound className="mr-2 h-4 w-4" /> Change password
                            </DropdownMenuItem>
                          ) : (
                            <>
                              <DropdownMenuItem onClick={() => setToReset(u)}>
                                <KeyRound className="mr-2 h-4 w-4" /> Reset password
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => toggleActive(u)}>
                                <Power className="mr-2 h-4 w-4" />
                                {u.disabled ? "Activate" : "Deactivate"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setToRemove(u)}
                                className="text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" /> Remove user
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>

      <AddUserDialog open={adding} onOpenChange={setAdding} onSubmit={add} />

      <Dialog open={Boolean(issued)} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>
              Give this to {issued?.email}. It is shown only once. They will choose their own
              password when they sign in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
            <code className="flex-1 break-all font-mono text-sm">{issued?.password}</code>
            <Button
              variant="ghost"
              size="icon"
              title="Copy"
              onClick={() => {
                if (!issued) return;
                void copyToClipboard(issued.password);
                toast.success("Copied");
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setIssued(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={changing} onOpenChange={setChanging}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
            <DialogDescription>Your other sessions will be signed out.</DialogDescription>
          </DialogHeader>
          <ChangePasswordForm onDone={() => setChanging(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(toReset)} onOpenChange={(open) => !open && !busy && setToReset(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              {toReset?.email} will be signed out and get a new temporary password to replace at the
              next sign-in.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToReset(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={reset} disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reset password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GlobalDeleteModal
        open={Boolean(toRemove)}
        onOpenChange={(open) => !open && setToRemove(null)}
        onDelete={remove}
        loading={busy}
        title="Remove user"
        confirmText="Remove"
        description={`${toRemove?.email ?? "This user"} will lose access to the dashboard immediately.`}
      />
    </Card>
  );
}

function AddUserDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string, email: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setEmail("");
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit(name, email);
    } catch (error) {
      toast.error(errorText(error, "Unable to add user"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add user</DialogTitle>
            <DialogDescription>
              A temporary password is generated for them. They replace it at their first sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="user-name">Name</Label>
            <Input id="user-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email</Label>
            <Input
              id="user-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add user
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
