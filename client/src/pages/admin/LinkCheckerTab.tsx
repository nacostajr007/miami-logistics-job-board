import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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

interface CheckResult {
  jobId: string;
  jobTitle: string;
  companyName: string;
  outcome: string;
  detail: string;
}

interface BatchResponse {
  results: CheckResult[];
  processed: number;
  total: number;
  hasMore: boolean;
  nextOffset: number;
}

function outcomeVariant(outcome: string): "default" | "destructive" | "secondary" {
  if (outcome === "active" || outcome === "ok") return "default";
  if (outcome === "expired" || outcome === "deleted") return "destructive";
  return "secondary";
}

export default function LinkCheckerTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const [processed, setProcessed] = useState(0);
  const [total, setTotal] = useState(0);
  const [results, setResults] = useState<CheckResult[]>([]);

  const run = async () => {
    setRunning(true);
    setResults([]);
    setProcessed(0);
    setTotal(0);
    let offset = 0;
    let processedSoFar = 0;
    const collected: CheckResult[] = [];
    try {
      // Batches of 10 until the server reports hasMore: false.
      for (;;) {
        const batch = await apiJson<BatchResponse>("POST", "/api/check-links", {
          batchSize: 10,
          offset,
        });
        collected.push(...batch.results);
        processedSoFar += batch.processed;
        setResults([...collected]);
        setProcessed(processedSoFar);
        // batch.total is the job count after this batch's deletions; the grand total is
        // what we've already checked plus what's still ahead of nextOffset.
        setTotal(processedSoFar + Math.max(0, batch.total - (batch.nextOffset ?? 0)));
        if (!batch.hasMore) break;
        offset = batch.nextOffset ?? offset + batch.processed;
      }
      queryClient.invalidateQueries({ queryKey: ["/api/jobs?status=All"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      const expiredCount = collected.filter(
        (r) => r.outcome === "expired" || r.outcome === "deleted",
      ).length;
      const uncheckedCount = collected.filter((r) => r.outcome === "error").length;
      toast({
        title: "Link check complete",
        description: `${processedSoFar} checked, ${expiredCount} expired/removed, ${uncheckedCount} couldn't be checked.`,
      });
    } catch (err) {
      toast({
        title: "Link check failed",
        description: stripStatusPrefix(err),
        variant: "destructive",
      });
    } finally {
      setRunning(false);
    }
  };

  const pct = total > 0 ? Math.round((processed / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-3">
          <Button onClick={run} disabled={running} data-testid="button-run-link-check">
            {running ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {running ? "Checking…" : "Run check"}
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Scans every job&apos;s URL for closed postings, dead links, and out-of-area listings, then
          deletes closed and out-of-area postings. Jobs whose site blocks the check are kept as they
          are.
        </p>
      </div>

      {(running || total > 0) && (
        <div className="space-y-1.5">
          <Progress value={pct} data-testid="progress-link-check" />
          <div className="text-sm text-muted-foreground" data-testid="text-progress">
            {processed} / {total} processed ({pct}%)
          </div>
        </div>
      )}

      {results.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Detail</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((r) => (
              <TableRow key={r.jobId} data-testid={`result-row-${r.jobId}`}>
                <TableCell className="font-medium">{r.jobTitle}</TableCell>
                <TableCell>{r.companyName}</TableCell>
                <TableCell>
                  <Badge variant={outcomeVariant(r.outcome)}>{r.outcome}</Badge>
                </TableCell>
                <TableCell>{r.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
