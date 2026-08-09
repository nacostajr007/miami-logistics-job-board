import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { SUPPORT_EMAIL } from "@shared/constants";
import { safeHref } from "@shared/urlSafety";
import type { JobWithCompany } from "@shared/schema";

const DEFAULT_INTRO = "Here are this week's verified Miami logistics openings:";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function jobMetaLine(job: JobWithCompany): string {
  return [job.location, job.job_type, job.salary_range].filter(Boolean).join(" · ");
}

export default function EmailTab() {
  const { toast } = useToast();
  const [intro, setIntro] = useState(DEFAULT_INTRO);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Always scoped to Active jobs, category All.
  const { data: allJobs = [] } = useQuery<JobWithCompany[]>({ queryKey: ["/api/jobs"] });

  const jobs = useMemo(() => {
    if (!search.trim()) return allJobs;
    const q = search.trim().toLowerCase();
    return allJobs.filter(
      (j) =>
        j.job_title.toLowerCase().includes(q) || (j.company_name || "").toLowerCase().includes(q),
    );
  }, [allJobs, search]);

  const allSelected = jobs.length > 0 && jobs.every((j) => selected.has(j.id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) for (const j of jobs) next.delete(j.id);
      else for (const j of jobs) next.add(j.id);
      return next;
    });
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedJobs = allJobs.filter((j) => selected.has(j.id));

  const html = useMemo(() => {
    const items = selectedJobs
      .map((j) => {
        const meta = jobMetaLine(j);
        const href = safeHref(j.job_url);
        let li = `<li><strong>${escapeHtml(j.job_title)}</strong> at ${escapeHtml(j.company_name || "")}`;
        if (meta) li += ` (${escapeHtml(meta)})`;
        if (href !== "#") li += ` — <a href="${escapeHtml(href)}">Apply</a>`;
        li += `</li>`;
        return li;
      })
      .join("");
    const raw = `<p>${escapeHtml(intro)}</p><ul>${items}</ul><p>Questions? Contact <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`;
    // Always sanitize with DOMPurify before rendering or copying.
    return DOMPurify.sanitize(raw, { ADD_ATTR: ["target", "rel"] });
  }, [selectedJobs, intro]);

  const text = useMemo(() => {
    const lines = selectedJobs.map((j) => {
      const href = safeHref(j.job_url);
      let line = `• ${j.job_title} at ${j.company_name || ""}`;
      if (href !== "#") line += ` — ${href}`;
      return line;
    });
    return `${intro}\n\n${lines.join("\n")}\n\nContact: ${SUPPORT_EMAIL}`;
  }, [selectedJobs, intro]);

  const copyHtml = async () => {
    await navigator.clipboard.writeText(html);
    toast({ title: "HTML copied to clipboard" });
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(text);
    toast({ title: "Plain text copied" });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="email-intro">Intro line</Label>
          <Input
            id="email-intro"
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            data-testid="input-email-intro"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email-search">Search active jobs</Label>
          <Input
            id="email-search"
            placeholder="title or company…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-email-search"
          />
        </div>
        <label className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
          <Checkbox
            checked={allSelected}
            onCheckedChange={toggleAll}
            data-testid="checkbox-email-select-all"
          />
          Select all ({jobs.length})
        </label>
        <div className="max-h-96 space-y-1 overflow-auto">
          {jobs.map((j) => (
            <label
              key={j.id}
              className="flex items-center gap-2 rounded-sm p-1.5 text-sm hover-elevate"
              data-testid={`email-row-${j.id}`}
            >
              <Checkbox checked={selected.has(j.id)} onCheckedChange={() => toggle(j.id)} />
              {j.job_title} — {j.company_name}
            </label>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Preview ({selected.size} selected)</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copyText} data-testid="button-copy-text">
              Text
            </Button>
            <Button variant="outline" size="sm" onClick={copyHtml} data-testid="button-copy-html">
              HTML
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div
            className="prose prose-sm max-w-none text-sm [&_a]:text-primary [&_ul]:list-disc [&_ul]:pl-5"
            data-testid="email-preview"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
