import { useEffect, useState } from "react";
import { rulesFor, type SafetyRule } from "@shared/safety-rules";
import { SAFETY_EVENT } from "@/lib/safetyEvents";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Shows guidance from the server's deterministic safety rules.
// Crisis and urgent rules open a dialog with call/text links; warnings show a toast.
// This is not affected by any display or tone preference.
export function SafetyGuidance() {
  const [rules, setRules] = useState<SafetyRule[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    const onSafety = (e: Event) => {
      const found = rulesFor((e as CustomEvent<string[]>).detail || []);
      const serious = found.filter((r) => r.level !== "warning");
      for (const r of found.filter((r) => r.level === "warning")) {
        toast({ title: r.title, description: r.message });
      }
      if (serious.length) setRules(serious);
    };
    window.addEventListener(SAFETY_EVENT, onSafety);
    return () => window.removeEventListener(SAFETY_EVENT, onSafety);
  }, [toast]);

  const open = rules.length > 0;
  const top = rules[0];
  const resources = Array.from(
    new Map(rules.flatMap((r) => r.resources).map((x) => [x.href, x])).values(),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && setRules([])}>
      {top && (
        <DialogContent className="max-w-md" role="alertdialog" aria-live="assertive">
          <DialogHeader>
            <DialogTitle>{top.title}</DialogTitle>
            <DialogDescription className="text-base text-foreground">{top.message}</DialogDescription>
          </DialogHeader>
          {rules.slice(1).map((r) => (
            <div key={r.id} className="text-sm">
              <p className="font-medium">{r.title}</p>
              <p className="text-muted-foreground">{r.message}</p>
            </div>
          ))}
          <div className="flex flex-col gap-2 pt-2">
            {resources.map((x) => (
              <Button key={x.href} asChild size="lg" className="min-h-11 w-full">
                <a href={x.href}>{x.label}</a>
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setRules([])}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
