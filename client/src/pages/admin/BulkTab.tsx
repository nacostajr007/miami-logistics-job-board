import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";
import { stripStatusPrefix } from "@/lib/utils";
import { JOB_CATEGORIES, JOB_STATUSES } from "@shared/constants";
import type { JobWithCompany } from "@shared/schema";

export default function BulkTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [setStatusTo, setSetStatusTo] = useState("");
  const [setCategoryTo, setSetCategoryTo] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: allJobs = [], isLoading } = useQuery<JobWithCompany[]>({
    queryKey: ["/api/jobs?status=All"],
  });

  const jobs = useMemo(() => {
    let list = allJobs;
    if (status !== "All") list = list.filter((j) => j.status === status);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (j) =>
          j.job_title.toLowerCase().includes(q) ||
          (j.company_name || "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [allJobs, status, search]);

  const allSelected = jobs.length > 0 && jobs.every((j) => selected.has(j.id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const j of jobs) next.delete(j.id);
      } else {
        for (const j of jobs) next.add(j.id);
      }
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

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/jobs?status=All"] });
    queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
  };

  const apply = async () => {
    setBusy(true);
    try {
      const updates: Record<string, string> = {};
      if (setStatusTo) updates.status = setStatusTo;
      if (setCategoryTo) updates.category = setCategoryTo;
      // Nested `updates` shape (server accepts flat too).
      const result = await apiJson<{ updated: number }>("POST", "/api/jobs/bulk", {
        ids: Array.from(selected),
        action: "update",
        updates,
      });
      toast({ title: "Bulk update complete", description: `${result.updated} jobs updated.` });
      setSelected(new Set());
      refresh();
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const bulkDelete = async () => {
    setBusy(true);
    try {
      const result = await apiJson<{ deleted: number }>("POST", "/api/jobs/bulk", {
        ids: Array.from(selected),
        action: "delete",
      });
      toast({ title: "Deleted", description: `${result.deleted} jobs deleted.` });
      setSelected(new Set());
      refresh();
    } catch (err) {
      toast({ title: "Failed", description: stripStatusPrefix(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const n = selected.size;
  const canApply = n > 0 && (setStatusTo !== "" || setCategoryTo !== "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-32" data-testid="select-bulk-status-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All</SelectItem>
            {JOB_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search…"
          className="w-56"
          data-testid="input-bulk-search"
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={setStatusTo || "unset"} onValueChange={(v) => setSetStatusTo(v === "unset" ? "" : v)}>
            <SelectTrigger className="w-36" data-testid="select-bulk-set-status">
              <SelectValue placeholder="Set status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unset">Set status…</SelectItem>
              {JOB_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={setCategoryTo || "unset"}
            onValueChange={(v) => setSetCategoryTo(v === "unset" ? "" : v)}
          >
            <SelectTrigger className="w-40" data-testid="select-bulk-set-category">
              <SelectValue placeholder="Set category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unset">Set category…</SelectItem>
              {JOB_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={apply} disabled={busy || !canApply} data-testid="button-bulk-apply">
            {busy && <Loader2 className="animate-spin" />}
            Apply to {n} selected
          </Button>
          <Button
            variant="destructive"
            onClick={bulkDelete}
            disabled={busy || n === 0}
            data-testid="button-bulk-delete"
          >
            Delete {n}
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
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                  data-testid="checkbox-bulk-select-all"
                />
              </TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id} data-testid={`bulk-row-${job.id}`}>
                <TableCell>
                  <Checkbox
                    checked={selected.has(job.id)}
                    onCheckedChange={() => toggle(job.id)}
                    aria-label={`Select ${job.job_title}`}
                    data-testid={`checkbox-bulk-${job.id}`}
                  />
                </TableCell>
                <TableCell className="font-medium">{job.job_title}</TableCell>
                <TableCell>{job.company_name}</TableCell>
                <TableCell>{job.category && <Badge variant="secondary">{job.category}</Badge>}</TableCell>
                <TableCell>
                  <Badge variant={job.status === "Active" ? "default" : "outline"}>{job.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
