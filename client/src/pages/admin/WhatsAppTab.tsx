import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { SUPPORT_EMAIL } from "@shared/constants";
import { safeHref } from "@shared/urlSafety";
import type { JobWithCompany } from "@shared/schema";
import { jobMetaLine } from "./EmailTab";

export default function WhatsAppTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Scoped only to Active jobs; no category filter, no intro-line input.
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

  const message = useMemo(() => {
    const parts: string[] = ["*Business & Logistics Career Opportunities* — verified openings"];
    for (const j of selectedJobs) {
      const lines = [`📦 *${j.job_title}* — ${j.company_name || ""}`];
      const meta = jobMetaLine(j);
      if (meta) lines.push(`   ${meta}`);
      const href = safeHref(j.job_url);
      if (href !== "#") lines.push(`   ${href}`);
      parts.push(lines.join("\n"));
    }
    parts.push(`📧 ${SUPPORT_EMAIL}`);
    return parts.join("\n\n");
  }, [selectedJobs]);

  const copy = async () => {
    await navigator.clipboard.writeText(message);
    toast({ title: "WhatsApp message copied" });
  };

  const openWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="whatsapp-search">Search active jobs</Label>
          <Input
            id="whatsapp-search"
            placeholder="title or company…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-whatsapp-search"
          />
        </div>
        <label className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
          <Checkbox
            checked={allSelected}
            onCheckedChange={toggleAll}
            data-testid="checkbox-whatsapp-select-all"
          />
          Select all ({jobs.length})
        </label>
        <div className="max-h-96 space-y-1 overflow-auto">
          {jobs.map((j) => (
            <label
              key={j.id}
              className="flex items-center gap-2 rounded-sm p-1.5 text-sm hover-elevate"
              data-testid={`whatsapp-row-${j.id}`}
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
            <Button variant="outline" size="sm" onClick={copy} data-testid="button-copy-whatsapp">
              <Copy />
              Copy
            </Button>
            <Button variant="outline" size="sm" onClick={openWhatsApp} data-testid="button-open-whatsapp">
              <ExternalLink />
              Open
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            readOnly
            rows={14}
            value={message}
            className="font-mono text-sm"
            data-testid="whatsapp-preview"
          />
        </CardContent>
      </Card>
    </div>
  );
}
