import { useEffect, useState } from "react";
import { format } from "date-fns";
import type { OpenLoop } from "@shared/schema";
import { CATEGORY_LABELS, type LoopCategory } from "@shared/open-loops";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface OpenLoopFormValues {
  title: string;
  details: string | null;
  category: LoopCategory;
  waitingOn: string | null;
  nextStep: string | null;
  dueDate: string | null; // ISO at local noon so the date never shifts across time zones
}

const EMPTY = { title: "", details: "", category: "medical" as LoopCategory, waitingOn: "", nextStep: "", dueDate: "" };

function toDateInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  return Number.isFinite(date.getTime()) ? format(date, "yyyy-MM-dd") : "";
}

export function OpenLoopForm({
  open,
  onOpenChange,
  initial,
  onSubmit,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: OpenLoop | null;
  onSubmit: (values: OpenLoopFormValues) => void;
  saving?: boolean;
}) {
  const [v, setV] = useState(EMPTY);

  useEffect(() => {
    if (!open) return;
    setV(
      initial
        ? {
            title: initial.title,
            details: initial.details ?? "",
            category: (initial.category as LoopCategory) ?? "medical",
            waitingOn: initial.waitingOn ?? "",
            nextStep: initial.nextStep ?? "",
            dueDate: toDateInput(initial.dueDate),
          }
        : EMPTY,
    );
  }, [open, initial]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setV((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.title.trim()) return;
    onSubmit({
      title: v.title.trim(),
      details: v.details.trim() || null,
      category: v.category,
      waitingOn: v.waitingOn.trim() || null,
      nextStep: v.nextStep.trim() || null,
      dueDate: v.dueDate ? new Date(`${v.dueDate}T12:00:00`).toISOString() : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{initial ? "Edit open loop" : "Add an open loop"}</DialogTitle>
            <DialogDescription>
              Something you're waiting to see resolved: a callback, a referral, a form, a result.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="loop-title">What needs to happen?</Label>
            <Input id="loop-title" value={v.title} onChange={set("title")}
              placeholder="e.g. Get referral to a dietitian" maxLength={200} required autoFocus className="min-h-11" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loop-category">Type</Label>
            <Select value={v.category} onValueChange={(c) => setV((p) => ({ ...p, category: c as LoopCategory }))}>
              <SelectTrigger id="loop-category" className="min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CATEGORY_LABELS) as LoopCategory[]).map((c) => (
                  <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loop-waiting">Waiting on (optional)</Label>
            <Input id="loop-waiting" value={v.waitingOn} onChange={set("waitingOn")}
              placeholder="e.g. Nephrology office" maxLength={200} className="min-h-11" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loop-next">Next step (optional)</Label>
            <Input id="loop-next" value={v.nextStep} onChange={set("nextStep")}
              placeholder="e.g. Call back Thursday if no reply" maxLength={500} className="min-h-11" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loop-due">Follow up by (optional)</Label>
            <Input id="loop-due" type="date" value={v.dueDate} onChange={set("dueDate")} className="min-h-11" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loop-details">Notes (optional)</Label>
            <Textarea id="loop-details" value={v.details} onChange={set("details")}
              placeholder="Reference numbers, who you spoke to, what they said" maxLength={2000} rows={3} />
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="min-h-11" disabled={saving || !v.title.trim()}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
