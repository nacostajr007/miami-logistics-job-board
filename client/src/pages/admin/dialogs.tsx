import { useEffect, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";

export function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiJson("POST", "/api/auth/change-password", { currentPassword, newPassword });
      toast({ title: "Password changed" });
      setCurrentPassword("");
      setNewPassword("");
      onOpenChange(false);
    } catch {
      toast({
        title: "Failed",
        description: "Check your current password (min 8 chars for new).",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              data-testid="input-current-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password-dialog">New password (min 8 characters)</Label>
            <Input
              id="new-password-dialog"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              data-testid="input-new-password"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} data-testid="button-change-password-submit">
              {busy && <Loader2 className="animate-spin" />}
              Change password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RecoveryKeyDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const [exists, setExists] = useState<boolean | null>(null);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setFreshKey(null);
      setCopied(false);
      return;
    }
    apiJson<{ exists: boolean }>("GET", "/api/auth/recovery-key")
      .then((r) => setExists(r.exists))
      .catch(() => setExists(null));
  }, [open]);

  const generate = async () => {
    setBusy(true);
    try {
      const r = await apiJson<{ recoveryKey: string }>("POST", "/api/auth/recovery-key");
      setFreshKey(r.recoveryKey);
      setExists(true);
    } catch {
      toast({ title: "Failed", description: "Could not generate a recovery key.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!freshKey) return;
    await navigator.clipboard.writeText(freshKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Recovery key</DialogTitle>
          <DialogDescription>
            {exists === null
              ? "Checking status…"
              : exists
                ? "Currently: a recovery key is set."
                : "Currently: no recovery key is set."}
          </DialogDescription>
        </DialogHeader>
        {freshKey ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={freshKey}
                className="font-mono"
                data-testid="input-fresh-recovery-key"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={copy}
                aria-label="Copy recovery key"
                data-testid="button-copy-recovery-key"
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
            <p className="text-sm font-medium text-destructive">
              Save this somewhere safe now — it will not be shown again.
            </p>
          </div>
        ) : (
          <DialogFooter>
            <Button onClick={generate} disabled={busy} data-testid="button-generate-recovery-key">
              {busy && <Loader2 className="animate-spin" />}
              Generate new recovery key
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
