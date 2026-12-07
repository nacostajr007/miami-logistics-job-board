import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, MapPin, Search, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Logo } from "@/components/Logo";
import { UtilityBar } from "@/components/UtilityBar";
import { PartnersStrip } from "@/components/PartnersStrip";
import { JOB_CATEGORIES, SUPPORT_EMAIL } from "@shared/constants";
import { parseSalaryValue } from "@shared/salary";
import { safeHref } from "@shared/urlSafety";
import type { JobWithCompany } from "@shared/schema";
import heroImage from "@/assets/hero-seaboard-marine-mdc.jpg";

const SORT_OPTIONS = [
  "Newest",
  "Oldest",
  "Company A–Z",
  "Company Z–A",
  "Title A–Z",
  "Pay (high → low)",
  "Pay (low → high)",
] as const;
type SortOption = (typeof SORT_OPTIONS)[number];

const ALPHABET = ["All", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];

function jobPostingJsonLd(job: JobWithCompany): string {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.job_title,
    datePosted: job.created_at,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company_name || undefined,
    },
  };
  if (job.location) {
    data.jobLocation = {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: job.location },
    };
  }
  if (job.job_type) data.employmentType = job.job_type;
  const href = safeHref(job.job_url);
  if (href !== "#") data.url = href;
  if (job.salary_range) data.baseSalary = job.salary_range;
  return JSON.stringify(data);
}

function JobCard({ job }: { job: JobWithCompany }) {
  const href = safeHref(job.job_url);
  const disabled = href === "#";
  return (
    <Card className="flex flex-col" data-testid={`card-job-${job.id}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(job) }}
      />
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold leading-tight">{job.job_title}</h3>
          {job.category && <Badge variant="secondary">{job.category}</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Building2 className="h-4 w-4 shrink-0" />
          <span>{job.company_name}</span>
        </div>
        {job.location && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>{job.location}</span>
          </div>
        )}
        {(job.job_type || job.salary_range) && (
          <div className="flex flex-wrap gap-1.5">
            {job.job_type && <Badge variant="outline">{job.job_type}</Badge>}
            {job.salary_range && <Badge variant="outline">{job.salary_range}</Badge>}
          </div>
        )}
        <div className="mt-auto pt-2">
          {disabled ? (
            <Button className="w-full" disabled data-testid={`button-apply-${job.id}`}>
              Apply
            </Button>
          ) : (
            <Button asChild className="w-full" data-testid={`button-apply-${job.id}`}>
              <a href={href} target="_blank" rel="noopener noreferrer">
                Apply
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const { data: jobs = [], isLoading } = useQuery<JobWithCompany[]>({
    queryKey: ["/api/jobs"],
  });

  const [category, setCategory] = useState<string>("All");
  const [letter, setLetter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("Newest");
  const [payMode, setPayMode] = useState<"Hourly" | "Annual">("Hourly");
  const [payMin, setPayMin] = useState("");
  const [payMax, setPayMax] = useState("");

  const filtered = useMemo(() => {
    let list = jobs.slice();
    if (category !== "All") list = list.filter((j) => j.category === category);
    if (letter !== "All") {
      const l = letter.toLowerCase();
      list = list.filter(
        (j) =>
          j.job_title.toLowerCase().startsWith(l) ||
          (j.company_name || "").toLowerCase().startsWith(l),
      );
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (j) =>
          j.job_title.toLowerCase().includes(q) ||
          (j.company_name || "").toLowerCase().includes(q),
      );
    }
    const min = payMin.trim() ? parseFloat(payMin) : null;
    const max = payMax.trim() ? parseFloat(payMax) : null;
    if (min != null || max != null) {
      list = list.filter((j) => {
        const parsed = parseSalaryValue(j.salary_range);
        const lo = payMode === "Hourly" ? parsed.minHourly : parsed.minAnnual;
        const hi = payMode === "Hourly" ? parsed.maxHourly : parsed.maxAnnual;
        if (lo == null && hi == null) return false;
        if (min != null && (hi ?? lo ?? 0) < min) return false;
        if (max != null && (lo ?? hi ?? Infinity) > max) return false;
        return true;
      });
    }
    const byDate = (j: JobWithCompany) => new Date(j.created_at as unknown as string).getTime();
    const byCompany = (j: JobWithCompany) => (j.company_name || "").toLowerCase();
    const byTitle = (j: JobWithCompany) => j.job_title.toLowerCase();
    const byPay = (j: JobWithCompany) => {
      const p = parseSalaryValue(j.salary_range);
      return p.maxAnnual ?? p.minAnnual;
    };
    switch (sort) {
      case "Newest":
        list.sort((a, b) => byDate(b) - byDate(a));
        break;
      case "Oldest":
        list.sort((a, b) => byDate(a) - byDate(b));
        break;
      case "Company A–Z":
        list.sort((a, b) => byCompany(a).localeCompare(byCompany(b)));
        break;
      case "Company Z–A":
        list.sort((a, b) => byCompany(b).localeCompare(byCompany(a)));
        break;
      case "Title A–Z":
        list.sort((a, b) => byTitle(a).localeCompare(byTitle(b)));
        break;
      case "Pay (high → low)":
        list.sort((a, b) => (byPay(b) ?? -1) - (byPay(a) ?? -1));
        break;
      case "Pay (low → high)":
        list.sort((a, b) => (byPay(a) ?? Infinity) - (byPay(b) ?? Infinity));
        break;
    }
    return list;
  }, [jobs, category, letter, search, sort, payMode, payMin, payMax]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <UtilityBar logoHref="/" />

      {/* White header bar */}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
          <Logo />
          <div>
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">
              Business &amp; Logistics Career Opportunities
            </h1>
            <div className="text-sm font-semibold">
              <span className="text-primary">Miami Dade College School of Global Business</span>
              <span className="text-muted-foreground"> × </span>
              <span style={{ color: "hsl(var(--brand-accent))" }}>Prologis Community Workforce Initiative</span>
            </div>
          </div>
        </div>
        <div className="brand-stripe" aria-hidden="true" />
      </header>

      {/* Hero banner */}
      <section className="relative">
        {/* Whole group photo, never cropped (object-contain); a blurred copy fills the sides. */}
        <div className="relative h-56 w-full overflow-hidden bg-black sm:h-96 lg:h-[30rem]">
          <img
            src={heroImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
          />
          <img
            src={heroImage}
            alt="Business & Logistics Academy students with Seaboard Marine and Miami Dade College School of Global Business staff at MDC Wolfson Campus"
            className="relative h-full w-full object-contain"
            data-testid="img-hero"
          />
        </div>
        <div className="mx-auto max-w-6xl px-4 py-6">
          <p className="text-lg font-bold text-primary">
            Verified jobs from company career pages only
          </p>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Business, finance, aviation, logistics, and skilled-trade jobs and internships across
            Miami-Dade and Broward. Every listing is sourced directly from the employer&apos;s own
            careers site, so you always apply through the real company.
          </p>
        </div>
      </section>

      {/* Filter bar */}
      <section className="mx-auto max-w-6xl space-y-3 px-4 pb-4">
        <div className="flex flex-wrap gap-1.5">
          {["All", ...JOB_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              data-testid={`chip-category-${c.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              className={`rounded-sm border px-3 py-1 text-xs font-medium transition-colors hover-elevate active-elevate ${
                category === c
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1">
          {ALPHABET.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLetter(l)}
              data-testid={`chip-letter-${l.toLowerCase()}`}
              className={`min-w-7 rounded-sm px-1.5 py-0.5 text-xs font-medium transition-colors hover-elevate active-elevate ${
                letter === l ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or company…"
              className="pl-8"
              data-testid="input-search"
            />
          </div>
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="w-44" data-testid="select-sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={payMode} onValueChange={(v) => setPayMode(v as "Hourly" | "Annual")}>
            <SelectTrigger className="w-28" data-testid="select-pay-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Hourly">Hourly</SelectItem>
              <SelectItem value="Annual">Annual</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="number"
            value={payMin}
            onChange={(e) => setPayMin(e.target.value)}
            placeholder="Min"
            className="w-24"
            data-testid="input-pay-min"
          />
          <Input
            type="number"
            value={payMax}
            onChange={(e) => setPayMax(e.target.value)}
            placeholder="Max"
            className="w-24"
            data-testid="input-pay-max"
          />
        </div>

        <div className="flex items-center gap-2 text-sm font-medium" data-testid="text-result-count">
          <ShieldCheck className="h-4 w-4 text-primary" />
          {filtered.length} {filtered.length === 1 ? "opening" : "openings"}
        </div>
      </section>

      {/* Job grid */}
      <main className="mx-auto max-w-6xl px-4 pb-12">
        {isLoading ? (
          <div className="py-16 text-center text-muted-foreground">Loading…</div>
        ) : filtered.length === 0 ? (
          <div
            className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground"
            data-testid="empty-state"
          >
            <Building2 className="h-10 w-10" />
            <p>No openings match your filters yet. Check back soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </main>

      <PartnersStrip />

      <footer className="border-t py-8">
        <div className="mx-auto max-w-6xl space-y-2 px-4 text-center text-sm text-muted-foreground">
          <p>
            Business &amp; Logistics Career Opportunities — a Miami Dade College School of Global
            Business &amp; Prologis Community Workforce Initiative. Miami-Dade &amp; Broward openings.
          </p>
          <p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
              Contact: {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
