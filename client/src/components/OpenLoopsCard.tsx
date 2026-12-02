import { Link } from "wouter";
import { isOverdue, sortForToday } from "@shared/open-loops";
import { useOpenLoops } from "@/hooks/useOpenLoops";
import { OpenLoopItem } from "@/components/OpenLoopItem";

// Today view: the few open loops that most need attention.
export default function OpenLoopsCard() {
  const { loops, isLoading, error } = useOpenLoops();
  if (isLoading || error) return null;

  const active = sortForToday(loops);
  const overdue = active.filter((l) => isOverdue(l)).length;
  const top = active.slice(0, 3);

  return (
    <section aria-labelledby="open-loops-heading" className="mb-4 rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="open-loops-heading" className="font-semibold text-neutral-900">Open loops</h2>
        <Link href="/loops" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          {active.length ? `See all (${active.length})` : "Add one"}
        </Link>
      </div>
      {active.length === 0 ? (
        <p className="text-sm text-neutral-600">
          Nothing you're waiting on. Track referrals, callbacks, forms, and results here.
        </p>
      ) : (
        <>
          {overdue > 0 && (
            <p className="mb-2 text-sm text-amber-700">
              {overdue === 1 ? "1 follow-up is past due." : `${overdue} follow-ups are past due.`}
            </p>
          )}
          <ul className="space-y-2">
            {top.map((l) => <OpenLoopItem key={l.id} loop={l} compact />)}
          </ul>
        </>
      )}
    </section>
  );
}
