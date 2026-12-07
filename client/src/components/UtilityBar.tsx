import mdcLogo from "@/assets/mdc-logo-white.png";
import prologisLogo from "@/assets/prologis-logo.svg";
import { ThemeToggle } from "./ThemeToggle";

// Official marks, unaltered: MDC "H white" logotype (mdc.edu/mktg/resources) and the
// Prologis logo as served by prologis.com (white wordmark, made for dark backgrounds).
export function UtilityBar({ logoHref = "/" }: { logoHref?: string }) {
  return (
    <div className="w-full text-white" style={{ backgroundColor: "hsl(var(--brand-mdc))" }}>
      <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <a href={logoHref} aria-label="Miami Dade College" data-testid="link-mdc-home">
            <img src={mdcLogo} alt="Miami Dade College" className="h-7 w-auto" />
          </a>
          <span className="h-6 w-px bg-white/40" aria-hidden="true" />
          <a
            href="https://www.prologis.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Prologis"
            data-testid="link-prologis-home"
          >
            <img src={prologisLogo} alt="Prologis" className="h-5 w-auto sm:h-6" />
          </a>
        </div>
        <ThemeToggle />
      </div>
    </div>
  );
}
