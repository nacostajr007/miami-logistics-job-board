import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, FileUp, Loader2, Merge, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { stripStatusPrefix } from "@/lib/utils";
import { COMPANY_HEADER_ALIASES, parseWorkbookRows } from "@/lib/excel";
import type { Company } from "@shared/schema";

interface CompanyFormState {
  company_name: string;
  industry: string;
  city: string;
  state: string;
  careers_url: string;
  notes: string;
}

const emptyForm: CompanyFormState = {
  company_name: "",
  industry: "",
  city: "",
  state: "FL",
  careers_url: "",
  notes: "",
};

interface DuplicateInfo {
  message: string;
  matchId: string;
}

function CompanyDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Company | null;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<CompanyFormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [duplicate, setDuplicate] = useState<DuplicateInfo | null>(null);
  const lastKey = useRef<string | null>(null);

  if (open) {
    const key = editing?.id ?? "__new__";
    if (lastKey.current !== key) {
      lastKey.current = key;
      setDuplicate(null);
      setForm(
        editing
          ? {
              company_name: editing.company_name,
              industry: editing.industry || "",
              city: editing.city || "",
              state: editing.state || "FL",
              careers_url: editing.careers_url || "",
              notes: editing.notes || "",
            }
          : emptyForm,
      );
    }
  } else if (lastKey.current !== null) {
    lastKey.current = null;
  }

  const set = (k: keyof CompanyFormState) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (overwriteId?: string) => {
    setBusy(true);
    try {
      if (editing) {
        await apiJson("PATCH", `/api/companies/${editing.id}`, form);
        toast({ title: "Company updated" });
      } else {
        await apiJson("POST", "/api/companies", overwriteId ? { ...form, overwriteId } : form);
        toast({ title: overwriteId ? "Company overwritten" : "Company added" });
      }
      setDuplicate(null);
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const e = err as Error & { status?: number; body?: { duplicate?: boolean; message?: string; match?: { id: string } } };
      // 409 duplicate: parse the JSON error body (message text stripped of its
      // leading "409: " prefix) and show the Possible duplicate alert.
      if (e.status === 409 && e.body?.duplicate && e.body.match) {
        setDuplicate({
          message: stripStatusPrefix(e),
          matchId: e.body.match.id,
        });
      } else {
        toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit company" : "Add company"}</DialogTitle>
        </DialogHeader>
        {duplicate && (
          <Alert variant="destructive" data-testid="alert-duplicate-company">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Possible duplicate</AlertTitle>
            <AlertDescription>
              <p>{duplicate.message}</p>
              <div className="mt-2 flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => save(duplicate.matchId)}
                  data-testid="button-overwrite-existing"
                >
                  Overwrite existing
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDuplicate(null)}
                  data-testid="button-cancel-overwrite"
                >
                  Cancel
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="company-name">Company name</Label>
            <Input
              id="company-name"
              required
              value={form.company_name}
              onChange={(e) => set("company_name")(e.target.value)}
              data-testid="input-company-name"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="company-industry">Industry</Label>
              <Input
                id="company-industry"
                value={form.industry}
                onChange={(e) => set("industry")(e.target.value)}
                data-testid="input-company-industry"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="company-city">City</Label>
              <Input
                id="company-city"
                value={form.city}
                onChange={(e) => set("city")(e.target.value)}
                data-testid="input-company-city"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="company-state">State</Label>
              <Input
                id="company-state"
                value={form.state}
                onChange={(e) => set("state")(e.target.value)}
                data-testid="input-company-state"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="company-careers-url">Careers URL</Label>
            <Input
              id="company-careers-url"
              type="text"
              value={form.careers_url}
              onChange={(e) => set("careers_url")(e.target.value)}
              data-testid="input-company-careers-url"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="company-notes">Notes</Label>
            <Textarea
              id="company-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes")(e.target.value)}
              data-testid="input-company-notes"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} data-testid="button-save-company">
              {busy && <Loader2 className="animate-spin" />}
              {editing ? "Save changes" : "Add company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MergeDialog({
  open,
  onOpenChange,
  companies,
  onMerged,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  companies: Company[];
  onMerged: () => void;
}) {
  const { toast } = useToast();
  const [keepId, setKeepId] = useState("");
  const [removeId, setRemoveId] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      // "Keep (primary)" → target_id; "Merge & remove (duplicate)" → source_id.
      await apiJson("POST", "/api/companies/merge", {
        source_id: removeId,
        target_id: keepId,
      });
      toast({ title: "Companies merged" });
      onMerged();
      onOpenChange(false);
      setKeepId("");
      setRemoveId("");
    } catch (err) {
      toast({ title: "Merge failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Merge companies</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Keep (primary)</Label>
            <Select value={keepId} onValueChange={setKeepId}>
              <SelectTrigger data-testid="select-merge-keep">
                <SelectValue placeholder="Select company to keep" />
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
            <Label>Merge &amp; remove (duplicate)</Label>
            <Select value={removeId} onValueChange={setRemoveId}>
              <SelectTrigger data-testid="select-merge-remove">
                <SelectValue placeholder="Select duplicate to merge & remove" />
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
          <DialogFooter>
            <Button
              onClick={submit}
              disabled={busy || !keepId || !removeId || keepId === removeId}
              data-testid="button-merge-submit"
            >
              {busy && <Loader2 className="animate-spin" />}
              Merge
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CompanyImportDialog({
  open,
  onOpenChange,
  companies,
  onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  companies: Company[];
  onImported: () => void;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => {
    // Exact, case-insensitive company-name match only.
    const names = new Set(companies.map((c) => c.company_name.trim().toLowerCase()));
    return rows.map((row) => {
      const name = (row.company_name || "").trim();
      if (!name) return { row, outcome: "error" as const };
      if (names.has(name.toLowerCase())) return { row, outcome: "duplicate" as const };
      return { row, outcome: "new" as const };
    });
  }, [rows, companies]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    try {
      const parsed = await parseWorkbookRows(file, COMPANY_HEADER_ALIASES, "Companies");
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
        "/api/companies/import",
        { rows, updateExisting },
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
          <DialogTitle>Import companies from Excel</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            data-testid="input-company-import-file"
          />
          {rows.length > 0 && (
            <>
              <div className="max-h-64 overflow-auto rounded-sm border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>City</TableHead>
                      <TableHead>Outcome</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.map((p, i) => (
                      <TableRow key={i}>
                        <TableCell>{p.row.company_name || "—"}</TableCell>
                        <TableCell>{p.row.city || "—"}</TableCell>
                        <TableCell>{p.outcome}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={updateExisting}
                  onCheckedChange={(v) => setUpdateExisting(v === true)}
                  data-testid="checkbox-company-import-update-existing"
                />
                Update existing companies on match
              </label>
              <DialogFooter>
                <Button onClick={submit} disabled={busy} data-testid="button-company-import-submit">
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

export default function CompaniesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);

  const { data: companies = [], isLoading } = useQuery<Company[]>({ queryKey: ["/api/companies"] });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    queryClient.invalidateQueries({ queryKey: ["/api/jobs?status=All"] });
    queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
  };

  const handleDelete = async (company: Company) => {
    try {
      await apiJson("DELETE", `/api/companies/${company.id}`);
      toast({ title: "Company deleted" });
      refresh();
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)} data-testid="button-import-companies">
            <FileUp />
            Import from Excel
          </Button>
          <Button variant="outline" onClick={() => setMergeOpen(true)} data-testid="button-merge-companies">
            <Merge />
            Merge
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            data-testid="button-add-company"
          >
            <Plus />
            Add Company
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
              <TableHead>Name</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Careers URL</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {companies.map((company) => (
              <TableRow key={company.id} data-testid={`company-row-${company.id}`}>
                <TableCell className="font-medium">{company.company_name}</TableCell>
                <TableCell>{company.industry}</TableCell>
                <TableCell>{company.city}</TableCell>
                <TableCell className="max-w-64 truncate">
                  {company.careers_url && (
                    <a
                      href={company.careers_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {company.careers_url}
                    </a>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditing(company);
                        setDialogOpen(true);
                      }}
                      aria-label="Edit company"
                      data-testid={`button-edit-company-${company.id}`}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(company)}
                      aria-label="Delete company"
                      data-testid={`button-delete-company-${company.id}`}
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

      <CompanyDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSaved={refresh} />
      <MergeDialog open={mergeOpen} onOpenChange={setMergeOpen} companies={companies} onMerged={refresh} />
      <CompanyImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        companies={companies}
        onImported={refresh}
      />
    </div>
  );
}
