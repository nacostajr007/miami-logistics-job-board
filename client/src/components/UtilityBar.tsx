import mdcLogo from "@/assets/mdc-logo.svg";
import { ThemeToggle } from "./ThemeToggle";

export function UtilityBar({ logoHref = "/" }: { logoHref?: string }) {
  return (
    <div className="w-full text-white" style={{ backgroundColor: "hsl(var(--brand-mdc))" }}>
      <div className="mx-auto flex h-10 max-w-6xl items-center justify-between px-4">
        <a href={logoHref} aria-label="Miami Dade College" data-testid="link-mdc-home">
          <img src={mdcLogo} alt="Miami Dade College" className="h-6" />
        </a>
        <ThemeToggle />
      </div>
    </div>
  );
}
