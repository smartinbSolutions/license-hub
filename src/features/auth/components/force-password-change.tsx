import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { useAuth } from "@/shared/auth/auth-context";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

// Shown instead of the dashboard after signing in with a temporary password.
export function ForcePasswordChange() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-lg">Choose your own password</CardTitle>
          <p className="text-sm text-muted-foreground">
            You signed in as {user?.email} with a temporary password. Enter it below as the current
            password, then pick a new one.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <ChangePasswordForm />
          <Button variant="ghost" size="sm" className="w-full" onClick={() => logout()}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
