import { useState } from "react";
import { format } from "date-fns";
import type { OpenLoop } from "@shared/schema";
import { CATEGORY_LABELS, STATUS_LABELS, isActive, isOverdue, type LoopCategory, type LoopStatus } from "@shared/open-loops";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface OpenLoopActions {
  onEdit: (loop: OpenLoop) => void;
  onStatus: (loop: OpenLoop, status: LoopStatus, outcome?: string | null) => void;
  onDelete: (loop: OpenLoop) => void;
}

function CloseLoopDialog({
  loop,
  onClose,
  onConfirm,
}: {
  loop: OpenLoop | null;
  onClose: () => void;
  onConfirm: (status: "resolved" | "dropped", outcome: string | null) => void;
}) {
  const [outcome, setOutcome] = useState("");
  return (
    <Dialog open={!!loop} onOpenChange={(o) => { if (!o) { setOutcome(""); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Close this loop</DialogTitle>
          <DialogDescription>{loop?.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="loop-outcome">What happened? (optional)</Label>
          <Textarea id="loop-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}
            placeholder="e.g. Referral approved, appointment on the 14th" maxLength={2000} rows={3} />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" className="min-h-11"
            onClick={() => { onConfirm("dropped", outcome.trim() || null); setOutcome(""); }}>
            No longer needed
          </Button>
          <Button className="min-h-11"
            onClick={() => { onConfirm("resolved", outcome.trim() || null); setOutcome(""); }}>
            Mark resolved
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function OpenLoopItem({ loop, actions, compact }: { loop: OpenLoop; actions?: OpenLoopActions; compact?: boolean }) {
  const [closing, setClosing] = useState<OpenLoop | null>(null);
  const overdue = isOverdue(loop);
  const active = isActive(loop);
  const due = loop.dueDate ? new Date(loop.dueDate) : null;

  return (
    <li className={`rounded-lg border bg-white p-3 ${overdue ? "border-amber-300" : "border-neutral-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`font-medium ${active ? "text-neutral-900" : "text-neutral-500 line-through"}`}>{loop.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-600">
            <Badge variant="secondary">{CATEGORY_LABELS[loop.category as LoopCategory] ?? loop.category}</Badge>
            {loop.status === "waiting" && <Badge variant="outline">{STATUS_LABELS.waiting}</Badge>}
            {!active && <Badge variant="outline">{STATUS_LABELS[loop.status as LoopStatus]}</Badge>}
            {due && active && (
              <span className={overdue ? "font-medium text-amber-700" : ""}>
                {overdue ? "Follow-up was due " : "Follow up by "}
                {format(due, "MMM d")}
              </span>
            )}
          </div>
        </div>
      </div>

      {!compact && (
        <div className="mt-2 space-y-1 text-sm text-neutral-700">
          {loop.waitingOn && <p><span className="text-neutral-500">Waiting on:</span> {loop.waitingOn}</p>}
          {loop.nextStep && <p><span className="text-neutral-500">Next step:</span> {loop.nextStep}</p>}
          {loop.details && <p className="whitespace-pre-wrap text-neutral-600">{loop.details}</p>}
          {loop.outcome && <p><span className="text-neutral-500">Outcome:</span> {loop.outcome}</p>}
        </div>
      )}
      {compact && loop.nextStep && <p className="mt-1 text-sm text-neutral-600">Next: {loop.nextStep}</p>}

      {actions && (
        <div className="mt-3 flex flex-wrap gap-2">
          {active ? (
            <>
              <Button size="sm" className="min-h-11" onClick={() => setClosing(loop)}>Close loop</Button>
              <Button size="sm" variant="outline" className="min-h-11"
                onClick={() => actions.onStatus(loop, loop.status === "waiting" ? "open" : "waiting")}>
                {loop.status === "waiting" ? "Back to to-do" : "I'm waiting on someone"}
              </Button>
              <Button size="sm" variant="ghost" className="min-h-11" onClick={() => actions.onEdit(loop)}>Edit</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" className="min-h-11" onClick={() => actions.onStatus(loop, "open")}>Reopen</Button>
          )}
          <Button size="sm" variant="ghost" className="min-h-11 text-neutral-500" onClick={() => actions.onDelete(loop)}
            aria-label={`Delete ${loop.title}`}>
            Delete
          </Button>
        </div>
      )}

      {actions && (
        <CloseLoopDialog loop={closing} onClose={() => setClosing(null)}
          onConfirm={(status, outcome) => { actions.onStatus(loop, status, outcome); setClosing(null); }} />
      )}
    </li>
  );
}
