import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Router, Route, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { ThemeProvider } from "@/lib/theme";
import { Toaster } from "@/components/ui/toaster";
import AdminPage from "@/pages/admin/AdminPage";
import AuthPage from "@/pages/admin/AuthPage";
import "./index.css";

function App() {
  // Default to #/admin if no hash is present on load.
  useEffect(() => {
    if (!window.location.hash || window.location.hash === "#") {
      window.location.hash = "#/admin";
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <Router hook={useHashLocation}>
          <Switch>
            <Route path="/auth" component={AuthPage} />
            <Route path="/admin" component={AdminPage} />
            <Route path="/" component={AdminPage} />
            <Route component={AdminPage} />
          </Switch>
        </Router>
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
