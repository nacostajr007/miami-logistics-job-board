import mdcLogo from "@/assets/mdc-logo-white.png";
import prologisLogo from "@/assets/prologis-logo.svg";

export function PartnersStrip() {
  return (
    <section className="border-t bg-muted/40 py-8" data-testid="partners-strip">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Workforce partners
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <span className="inline-flex items-center rounded-sm px-4 py-2" style={{ backgroundColor: "hsl(var(--brand-mdc))" }}>
            <img src={mdcLogo} alt="Miami Dade College" className="h-8 w-auto" />
          </span>
          <span className="inline-flex items-center rounded-sm px-4 py-2" style={{ backgroundColor: "#1b1b1b" }}>
            <img src={prologisLogo} alt="Prologis" className="h-7 w-auto" />
          </span>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          In partnership with <strong>Miami Dade College&apos;s School of Global Business</strong> and{" "}
          <strong>Prologis</strong> — Community Workforce Initiative (CWI).
        </p>
      </div>
    </section>
  );
}
