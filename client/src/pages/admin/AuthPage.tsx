import { useState } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { UtilityBar } from "@/components/UtilityBar";
import { Logo } from "@/components/Logo";
import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";
import { setAuth } from "@/lib/authToken";
import { sanitizeNextParam } from "@/lib/useAuth";
import { stripStatusPrefix } from "@/lib/utils";

function readNextParam(): string {
  const search = new URLSearchParams(window.location.search);
  let next = search.get("next");
  if (!next) {
    const hash = window.location.hash;
    const qIndex = hash.indexOf("?");
    if (qIndex >= 0) {
      next = new URLSearchParams(hash.slice(qIndex + 1)).get("next");
    }
  }
  return sanitizeNextParam(next);
}

export default function AuthPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const goNext = () => {
    const next = readNextParam();
    navigate(next.startsWith("/admin") ? "/admin" : next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await apiJson<{ token: string; email: string }>("POST", "/api/auth/login", {
        email,
        password,
      });
      setAuth(result.token, result.email);
      goNext();
    } catch (err) {
      toast({
        title: "Sign in failed",
        description: stripStatusPrefix(err),
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiJson("POST", "/api/auth/reset-password", {
        email,
        recoveryKey,
        newPassword,
      });
      toast({
        title: "Password reset",
        description:
          "Your password has been reset and the recovery key has now been used up. Sign in with your new password.",
      });
      setMode("login");
      setPassword("");
      setRecoveryKey("");
      setNewPassword("");
    } catch (err) {
      toast({
        title: "Reset failed",
        description: stripStatusPrefix(err),
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <UtilityBar logoHref="./index.html" />
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16">
        <div className="mb-6 flex items-center gap-3">
          <Logo />
          <div className="font-bold">Admin — Business &amp; Logistics Careers</div>
        </div>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>{mode === "login" ? "Sign in" : "Reset password"}</CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Admin access only. There is no sign-up."
                : "Use your one-time recovery key to set a new password."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {mode === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    data-testid="input-auth-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    data-testid="input-auth-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy} data-testid="button-sign-in">
                  {busy && <Loader2 className="animate-spin" />}
                  Sign in
                </Button>
                <button
                  type="button"
                  className="w-full text-center text-sm text-primary hover:underline"
                  onClick={() => setMode("reset")}
                  data-testid="link-forgot-password"
                >
                  Forgot password? Use recovery key
                </button>
              </form>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Email</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    data-testid="input-reset-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="recovery-key">Recovery key</Label>
                  <Input
                    id="recovery-key"
                    type="text"
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    autoComplete="off"
                    spellCheck={false}
                    value={recoveryKey}
                    onChange={(e) => setRecoveryKey(e.target.value)}
                    required
                    data-testid="input-recovery-key"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New password (min 8 characters)</Label>
                  <Input
                    id="new-password"
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    data-testid="input-reset-new-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy} data-testid="button-reset-password">
                  {busy && <Loader2 className="animate-spin" />}
                  Reset password
                </Button>
                <button
                  type="button"
                  className="w-full text-center text-sm text-primary hover:underline"
                  onClick={() => setMode("login")}
                  data-testid="link-back-to-login"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
