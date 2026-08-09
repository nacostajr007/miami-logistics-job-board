import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Link as LinkIcon, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";
import { getToken } from "@/lib/authToken";
import { stripStatusPrefix } from "@/lib/utils";
import { JOB_HEADER_ALIASES, parseWorkbookRows } from "@/lib/excel";
import { JOB_CATEGORIES, JOB_STATUSES, JOB_TYPES } from "@shared/constants";
import type { Company, JobWithCompany } from "@shared/schema";

interface JobFormState {
  company_id: string;
  job_title: string;
  job_url: string;
  location: string;
  salary_range: string;
  category: string;
  job_type: string;
  status: string;
  notes: string;
}

const emptyForm: JobFormState = {
  company_id: "",
  job_title: "",
  job_url: "",
  location: "",
  salary_range: "",
  category: "none",
  job_type: "none",
  status: "Active",
  notes: "",
};

function JobDialog({
  open,
  onOpenChange,
  companies,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  companies: Company[];
  editing: JobWithCompany | null;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<JobFormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const lastEditingId = useRef<string | null>(null);

  if (open) {
    const key = editing?.id ?? "__new__";
    if (lastEditingId.current !== key) {
      lastEditingId.current = key;
      setForm(
        editing
          ? {
              company_id: editing.company_id,
              job_title: editing.job_title,
              job_url: editing.job_url || "",
              location: editing.location || "",
              salary_range: editing.salary_range || "",
              category: editing.category || "none",
              job_type: editing.job_type || "none",
              status: editing.status,
              notes: editing.notes || "",
            }
          : emptyForm,
      );
    }
  } else if (lastEditingId.current !== null) {
    lastEditingId.current = null;
  }

  const set = (k: keyof JobFormState) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        company_id: form.company_id,
        job_title: form.job_title,
        job_url: form.job_url,
        location: form.location,
        salary_range: form.salary_range,
        category: form.category === "none" ? null : form.category,
        job_type: form.job_type === "none" ? null : form.job_type,
        status: form.status,
        notes: form.notes,
      };
      if (editing) {
        await apiJson("PATCH", `/api/jobs/${editing.id}`, payload);
        toast({ title: "Job updated" });
      } else {
        await apiJson("POST", "/api/jobs", payload);
        toast({ title: "Job added" });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit job" : "Add job"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Company</Label>
            <Select value={form.company_id} onValueChange={set("company_id")}>
              <SelectTrigger data-testid="select-job-company">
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
            <Label htmlFor="job-title">Job title</Label>
            <Input
              id="job-title"
              required
              value={form.job_title}
              onChange={(e) => set("job_title")(e.target.value)}
              data-testid="input-job-title"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-url">Job URL (http, https, or mailto)</Label>
            <Input
              id="job-url"
              type="text"
              value={form.job_url}
              onChange={(e) => set("job_url")(e.target.value)}
              data-testid="input-job-url"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="job-location">Location</Label>
              <Input
                id="job-location"
                value={form.location}
                onChange={(e) => set("location")(e.target.value)}
                data-testid="input-job-location"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-salary">Salary range</Label>
              <Input
                id="job-salary"
                value={form.salary_range}
                onChange={(e) => set("salary_range")(e.target.value)}
                data-testid="input-job-salary"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={set("category")}>
                <SelectTrigger data-testid="select-job-category">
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
              <Select value={form.job_type} onValueChange={set("job_type")}>
                <SelectTrigger data-testid="select-job-type">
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
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={set("status")}>
                <SelectTrigger data-testid="select-job-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-notes">Notes</Label>
            <Textarea
              id="job-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes")(e.target.value)}
              data-testid="input-job-notes"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy || !form.company_id} data-testid="button-save-job">
              {busy && <Loader2 className="animate-spin" />}
              {editing ? "Save changes" : "Add job"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type PreviewOutcome = "new" | "duplicate" | "new company" | "error";

function JobImportDialog({
  open,
  onOpenChange,
  jobs,
  companies,
  onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  jobs: JobWithCompany[];
  companies: Company[];
  onImported: () => void;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [createMissingCompanies, setCreateMissingCompanies] = useState(true);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => {
    const existingKeys = new Set<string>();
    for (const j of jobs) {
      const company = (j.company_name || "").trim().toLowerCase();
      existingKeys.add(`${company}|t|${j.job_title.trim().toLowerCase()}`);
      if (j.job_url) existingKeys.add(`${company}|u|${j.job_url.trim().toLowerCase()}`);
    }
    const companyNames = new Set(companies.map((c) => c.company_name.trim().toLowerCase()));
    return rows.map((row) => {
      const title = (row.job_title || "").trim();
      const company = (row.company || "").trim();
      if (!title || !company) return { row, outcome: "error" as PreviewOutcome };
      const cLower = company.toLowerCase();
      const tKey = `${cLower}|t|${title.toLowerCase()}`;
      const uKey = row.job_url ? `${cLower}|u|${row.job_url.trim().toLowerCase()}` : null;
      if (existingKeys.has(tKey) || (uKey && existingKeys.has(uKey))) {
        return { row, outcome: "duplicate" as PreviewOutcome };
      }
      if (!companyNames.has(cLower)) return { row, outcome: "new company" as PreviewOutcome };
      return { row, outcome: "new" as PreviewOutcome };
    });
  }, [rows, jobs, companies]);

  const counts = useMemo(() => {
    const c: Record<PreviewOutcome, number> = { new: 0, duplicate: 0, "new company": 0, error: 0 };
    for (const p of preview) c[p.outcome]++;
    return c;
  }, [preview]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    try {
      // Use the "Jobs" sheet if present (case-insensitive), else the first sheet.
      const parsed = await parseWorkbookRows(file, JOB_HEADER_ALIASES, "Jobs");
      setRows(parsed);
    } catch (err) {
      toast({ title: "Failed to read file", description: stripStatusPrefix(err), variant: "destructive" });
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const result = await apiJson<{ created: number; updated: number; skipped: number; errored: number }>(
        "POST",
        "/api/jobs/import",
        { rows, updateExisting, createMissingCompanies },
      );
      toast({
        title: "Import complete",
        description: `${result.created} created, ${result.updated} updated, ${result.skipped} skipped, ${result.errored} errored.`,
      });
      onImported();
      onOpenChange(false);
      setRows([]);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      toast({ title: "Import failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import from Excel</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            data-testid="input-job-import-file"
          />
          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge>{counts.new} new</Badge>
                <Badge variant="secondary">{counts.duplicate} duplicate</Badge>
                <Badge variant="outline">{counts["new company"]} new company</Badge>
                <Badge variant="destructive">{counts.error} error</Badge>
              </div>
              <div className="max-h-64 overflow-auto rounded-sm border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Outcome</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.map((p, i) => (
                      <TableRow key={i}>
                        <TableCell>{p.row.job_title || "—"}</TableCell>
                        <TableCell>{p.row.company || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              p.outcome === "new"
                                ? "default"
                                : p.outcome === "error"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {p.outcome}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={updateExisting}
                  onCheckedChange={(v) => setUpdateExisting(v === true)}
                  data-testid="checkbox-job-import-update-existing"
                />
                Update existing jobs on match
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={createMissingCompanies}
                  onCheckedChange={(v) => setCreateMissingCompanies(v === true)}
                  data-testid="checkbox-job-import-create-companies"
                />
                Create companies that don&apos;t exist yet
              </label>
              <DialogFooter>
                <Button onClick={submit} disabled={busy} data-testid="button-job-import-submit">
                  {busy && <Loader2 className="animate-spin" />}
                  Import {rows.length} rows
                </Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function JobsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("Active");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<JobWithCompany | null>(null);

  const { data: jobs = [], isLoading } = useQuery<JobWithCompany[]>({
    queryKey: ["/api/jobs?status=All"],
  });
  const { data: companies = [] } = useQuery<Company[]>({ queryKey: ["/api/companies"] });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/jobs?status=All"] });
    queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
  };

  const filtered = useMemo(() => {
    let list = jobs;
    if (status !== "All") list = list.filter((j) => j.status === status);
    if (category !== "All") list = list.filter((j) => j.category === category);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (j) =>
          j.job_title.toLowerCase().includes(q) ||
          (j.company_name || "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [jobs, status, category, search]);

  const handleDelete = async (job: JobWithCompany) => {
    try {
      await apiJson("DELETE", `/api/jobs/${job.id}`);
      toast({ title: "Job deleted" });
      refresh();
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    }
  };

  const handleExport = () => {
    const token = getToken();
    window.open(`/api/export-token.xlsx?token=${encodeURIComponent(token || "")}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-32" data-testid="select-jobs-status-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["Active", "Expired", "Unknown", "All"].map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-40" data-testid="select-jobs-category-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All</SelectItem>
            {JOB_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search…"
          className="w-56"
          data-testid="input-jobs-search"
        />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)} data-testid="button-import-jobs">
            <FileUp />
            Import from Excel
          </Button>
          <Button variant="outline" onClick={handleExport} data-testid="button-export">
            Export
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            data-testid="button-add-job"
          >
            <Plus />
            Add Job
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>URL</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((job) => (
              <TableRow key={job.id} data-testid={`job-row-${job.id}`}>
                <TableCell className="font-medium">{job.job_title}</TableCell>
                <TableCell>{job.company_name}</TableCell>
                <TableCell>{job.location}</TableCell>
                <TableCell>{job.category && <Badge variant="secondary">{job.category}</Badge>}</TableCell>
                <TableCell>
                  <Badge variant={job.status === "Active" ? "default" : "outline"}>{job.status}</Badge>
                </TableCell>
                <TableCell>
                  {job.job_url && (
                    <a
                      href={job.job_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open job URL"
                    >
                      <LinkIcon className="h-4 w-4 text-primary" />
                    </a>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditing(job);
                        setDialogOpen(true);
                      }}
                      aria-label="Edit job"
                      data-testid={`button-edit-job-${job.id}`}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(job)}
                      aria-label="Delete job"
                      data-testid={`button-delete-job-${job.id}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <JobDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        companies={companies}
        editing={editing}
        onSaved={refresh}
      />
      <JobImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        jobs={jobs}
        companies={companies}
        onImported={refresh}
      />
    </div>
  );
}
