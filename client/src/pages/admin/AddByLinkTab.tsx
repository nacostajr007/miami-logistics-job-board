import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Sparkles, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";
import { stripStatusPrefix } from "@/lib/utils";
import { JOB_CATEGORIES, JOB_TYPES } from "@shared/constants";
import { jobUrlKey } from "@shared/jobUrlKey";
import { normalizeCompanyName } from "@shared/companyName";
import { parseStructuredText } from "@shared/textParse";
import type { Company, JobWithCompany } from "@shared/schema";

interface Draft {
  company_id: string;
  job_title: string;
  job_url: string;
  location: string;
  salary_range: string;
  category: string;
  job_type: string;
  notes: string;
}

const emptyDraft: Draft = {
  company_id: "",
  job_title: "",
  job_url: "",
  location: "",
  salary_range: "",
  category: "none",
  job_type: "none",
  notes: "",
};

interface ExtractedFields {
  job_title?: string | null;
  company_name?: string | null;
  location?: string | null;
  job_type?: string | null;
  category?: string | null;
  salary_range?: string | null;
  description?: string | null;
  job_url?: string | null;
}

export default function AddByLinkTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [duplicateAck, setDuplicateAck] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);

  const { data: jobs = [] } = useQuery<JobWithCompany[]>({ queryKey: ["/api/jobs?status=All"] });
  const { data: companies = [] } = useQuery<Company[]>({ queryKey: ["/api/companies"] });

  // Duplicate-detection maps over all existing jobs.
  const { urlKeyMap, titleCompanyMap } = useMemo(() => {
    const urlKeyMap = new Map<string, JobWithCompany>();
    const titleCompanyMap = new Map<string, JobWithCompany>();
    for (const j of jobs) {
      const key = jobUrlKey(j.job_url);
      if (key && !urlKeyMap.has(key)) urlKeyMap.set(key, j);
      const tc = `${j.job_title.toLowerCase()}::${normalizeCompanyName(j.company_name || "")}`;
      if (!titleCompanyMap.has(tc)) titleCompanyMap.set(tc, j);
    }
    return { urlKeyMap, titleCompanyMap };
  }, [jobs]);

  const selectedCompany = companies.find((c) => c.id === draft.company_id);

  const duplicateSignals = useMemo(() => {
    const signals: string[] = [];
    const key = jobUrlKey(draft.job_url);
    if (key && urlKeyMap.has(key)) {
      signals.push(`same job URL as "${urlKeyMap.get(key)!.job_title}"`);
    }
    if (draft.job_title && selectedCompany) {
      const tc = `${draft.job_title.toLowerCase()}::${normalizeCompanyName(selectedCompany.company_name)}`;
      if (titleCompanyMap.has(tc)) {
        signals.push(`same title + company as an existing job`);
      }
    }
    return signals;
  }, [draft.job_url, draft.job_title, selectedCompany, urlKeyMap, titleCompanyMap]);

  const isDuplicate = duplicateSignals.length > 0;

  const applyExtracted = (data: ExtractedFields, fallbackUrl?: string) => {
    const matchCompany = data.company_name
      ? companies.find(
          (c) =>
            c.company_name.trim().toLowerCase() === data.company_name!.trim().toLowerCase() ||
            normalizeCompanyName(c.company_name) === normalizeCompanyName(data.company_name!),
        )
      : undefined;
    setDraft({
      company_id: matchCompany?.id || "",
      job_title: data.job_title || "",
      job_url: data.job_url || fallbackUrl || "",
      location: data.location || "",
      salary_range: data.salary_range || "",
      category: data.category || "none",
      job_type: data.job_type || "none",
      notes: data.description || "",
    });
    setDuplicateAck(false);
  };

  const extractUrl = async () => {
    if (!sourceUrl.trim()) return;
    setExtracting(true);
    setWarning(null);
    try {
      const data = await apiJson<ExtractedFields & { warnings?: string[] }>(
        "POST",
        "/api/extract-from-url",
        { url: sourceUrl.trim() },
      );
      // If the AI didn't return a job_url, fall back to the pasted source URL.
      applyExtracted(data, sourceUrl.trim());
      if (data.warnings?.length) setWarning(data.warnings.join(" "));
    } catch (err) {
      toast({ title: "Extraction failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setExtracting(false);
    }
  };

  const extractText = async () => {
    const text = rawText;
    if (!text.trim()) return;
    setExtracting(true);
    setWarning(null);

    // Local, deterministic parser runs first.
    const local = parseStructuredText(text);

    let ai: ExtractedFields = {};
    let aiFailed = false;
    if (text.trim().length >= 20) {
      try {
        const res = await apiJson<{ data: ExtractedFields; warnings: string[] }>(
          "POST",
          "/api/extract-from-text",
          { text },
        );
        ai = res.data || {};
        if (res.warnings?.length) setWarning(res.warnings.join(" "));
      } catch {
        aiFailed = true;
      }
    } else {
      aiFailed = true;
    }

    if (aiFailed) {
      setWarning("AI extraction unavailable — used local text parser only.");
    }

    // Merge rule: first non-empty value wins — local first, then AI.
    const merged: ExtractedFields = {
      job_title: local.job_title || ai.job_title || null,
      company_name: local.company_name || ai.company_name || null,
      location: local.location || ai.location || null,
      job_type: local.job_type || ai.job_type || null,
      category: ai.category || null,
      salary_range: local.salary_range || ai.salary_range || null,
      description: local.description || ai.description || null,
      job_url: local.job_url || ai.job_url || null,
    };
    applyExtracted(merged);
    setExtracting(false);
  };

  const resetForm = () => {
    setDraft(emptyDraft);
    setDuplicateAck(false);
    setWarning(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiJson("POST", "/api/jobs", {
        company_id: draft.company_id,
        job_title: draft.job_title,
        job_url: draft.job_url,
        location: draft.location,
        salary_range: draft.salary_range,
        category: draft.category === "none" ? null : draft.category,
        job_type: draft.job_type === "none" ? null : draft.job_type,
        notes: draft.notes,
        status: "Active",
      });
      toast({ title: "Job added to board" });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs?status=All"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      resetForm();
      setRawText("");
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof Draft) => (v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (k === "job_url" || k === "job_title" || k === "company_id") setDuplicateAck(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <Tabs defaultValue="url">
          <TabsList>
            <TabsTrigger value="url" data-testid="tab-from-url">
              <Sparkles className="h-4 w-4" />
              From URL
            </TabsTrigger>
            <TabsTrigger value="text" data-testid="tab-from-text">
              <Type className="h-4 w-4" />
              From Text
            </TabsTrigger>
          </TabsList>
          <TabsContent value="url" className="space-y-3">
            <Label htmlFor="source-url">Job posting URL</Label>
            <Input
              id="source-url"
              type="text"
              placeholder="https://…"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              data-testid="input-source-url"
            />
            <Button onClick={extractUrl} disabled={extracting || !sourceUrl.trim()} data-testid="button-extract-url">
              {extracting ? <Loader2 className="animate-spin" /> : <Sparkles />}
              Extract job details
            </Button>
          </TabsContent>
          <TabsContent value="text" className="space-y-3">
            <Label htmlFor="raw-text">Paste job posting text</Label>
            <Textarea
              id="raw-text"
              rows={10}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"Title: …\nCompany: …\nLocation: …"}
              data-testid="input-raw-text"
            />
            <Button onClick={extractText} disabled={extracting || !rawText.trim()} data-testid="button-extract-text">
              {extracting ? <Loader2 className="animate-spin" /> : <Type />}
              Parse text
            </Button>
          </TabsContent>
        </Tabs>
        {warning && (
          <Alert data-testid="alert-extraction-warning">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{warning}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* Draft review form */}
      <div className="space-y-3">
        {isDuplicate && (
          <Alert variant="destructive" data-testid="alert-duplicate-job">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Possible duplicate detected</AlertTitle>
            <AlertDescription>
              <p>Matched: {duplicateSignals.join("; ")}.</p>
              {!duplicateAck && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => setDuplicateAck(true)}
                  data-testid="button-save-anyway"
                >
                  Save anyway
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
        <div className="space-y-1.5">
          <Label>Company</Label>
          <Select value={draft.company_id} onValueChange={set("company_id")}>
            <SelectTrigger data-testid="select-draft-company">
              <SelectValue placeholder="Select a company" />
            </SelectTrigger>
            <SelectContent>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.company_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="draft-title">Job title</Label>
          <Input
            id="draft-title"
            required
            value={draft.job_title}
            onChange={(e) => set("job_title")(e.target.value)}
            data-testid="input-draft-title"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="draft-url">Job URL (http, https, or mailto)</Label>
          <Input
            id="draft-url"
            type="text"
            value={draft.job_url}
            onChange={(e) => set("job_url")(e.target.value)}
            data-testid="input-draft-url"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="draft-location">Location</Label>
            <Input
              id="draft-location"
              value={draft.location}
              onChange={(e) => set("location")(e.target.value)}
              data-testid="input-draft-location"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="draft-salary">Salary</Label>
            <Input
              id="draft-salary"
              value={draft.salary_range}
              onChange={(e) => set("salary_range")(e.target.value)}
              data-testid="input-draft-salary"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={draft.category} onValueChange={set("category")}>
              <SelectTrigger data-testid="select-draft-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {JOB_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={draft.job_type} onValueChange={set("job_type")}>
              <SelectTrigger data-testid="select-draft-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {JOB_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="draft-notes">Notes / description</Label>
          <Textarea
            id="draft-notes"
            rows={4}
            value={draft.notes}
            onChange={(e) => set("notes")(e.target.value)}
            data-testid="input-draft-notes"
          />
        </div>
        <Button
          onClick={save}
          disabled={saving || !draft.company_id || !draft.job_title.trim() || (isDuplicate && !duplicateAck)}
          aria-label="Add Job to Board"
          data-testid="button-add-to-board"
        >
          {saving && <Loader2 className="animate-spin" />}
          Add Job to Board
        </Button>
      </div>
    </div>
  );
}
