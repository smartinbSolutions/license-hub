import { Card, CardContent } from "@/shared/components/ui/card";
import { Settings } from "lucide-react";

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Admin users and account security.</p>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
          <Settings className="h-8 w-8 text-muted-foreground" />
          <div className="font-medium">Coming soon</div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Admin users, password policy and sign-in security will live here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
