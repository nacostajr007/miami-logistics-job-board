import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo } from "@/components/Logo";
import { UtilityBar } from "@/components/UtilityBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/lib/useAuth";
import { setAuth } from "@/lib/authToken";
import { apiJson } from "@/lib/api";
import { ChangePasswordDialog, RecoveryKeyDialog } from "./dialogs";
import JobsTab from "./JobsTab";
import CompaniesTab from "./CompaniesTab";
import AddByLinkTab from "./AddByLinkTab";
import BulkTab from "./BulkTab";
import EmailTab from "./EmailTab";
import WhatsAppTab from "./WhatsAppTab";
import LinkCheckerTab from "./LinkCheckerTab";

export default function AdminPage() {
  const { token, email } = useAuth();
  const [, navigate] = useLocation();
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  if (!token) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <UtilityBar logoHref="./index.html" />
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
          <Logo />
          <p>You need to sign in to access the admin panel.</p>
          <Button onClick={() => navigate("/auth?next=/admin")} data-testid="button-go-to-sign-in">
            Go to sign in
          </Button>
        </div>
      </div>
    );
  }

  const signOut = async () => {
    try {
      await apiJson("POST", "/api/auth/logout");
    } catch {
      // ignore
    }
    setAuth(null, null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <UtilityBar logoHref="./index.html" />
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Logo />
          <div className="font-bold">Admin — Business &amp; Logistics Careers</div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground" data-testid="text-signed-in-as">
              Signed in as {email}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setChangePwOpen(true)}
              data-testid="button-change-password"
            >
              Change Password
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRecoveryOpen(true)}
              data-testid="button-recovery-key"
            >
              Recovery Key
            </Button>
            <span className="rounded-sm bg-sidebar">
              <ThemeToggle />
            </span>
            <Button variant="outline" size="sm" onClick={signOut} data-testid="button-sign-out">
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Tabs defaultValue="jobs">
          <TabsList className="flex h-auto flex-wrap">
            <TabsTrigger value="jobs" data-testid="tab-jobs">
              Jobs
            </TabsTrigger>
            <TabsTrigger value="companies" data-testid="tab-companies">
              Companies
            </TabsTrigger>
            <TabsTrigger value="addlink" data-testid="tab-addlink">
              Add by Link
            </TabsTrigger>
            <TabsTrigger value="bulk" data-testid="tab-bulk">
              Bulk Editor
            </TabsTrigger>
            <TabsTrigger value="email" data-testid="tab-email">
              Email Generator
            </TabsTrigger>
            <TabsTrigger value="whatsapp" data-testid="tab-whatsapp">
              WhatsApp
            </TabsTrigger>
            <TabsTrigger value="cdl" data-testid="tab-cdl">
              Expired Link Checker
            </TabsTrigger>
          </TabsList>
          <TabsContent value="jobs">
            <JobsTab />
          </TabsContent>
          <TabsContent value="companies">
            <CompaniesTab />
          </TabsContent>
          <TabsContent value="addlink">
            <AddByLinkTab />
          </TabsContent>
          <TabsContent value="bulk">
            <BulkTab />
          </TabsContent>
          <TabsContent value="email">
            <EmailTab />
          </TabsContent>
          <TabsContent value="whatsapp">
            <WhatsAppTab />
          </TabsContent>
          <TabsContent value="cdl">
            <LinkCheckerTab />
          </TabsContent>
        </Tabs>
      </main>

      <ChangePasswordDialog open={changePwOpen} onOpenChange={setChangePwOpen} />
      <RecoveryKeyDialog open={recoveryOpen} onOpenChange={setRecoveryOpen} />
    </div>
  );
}
