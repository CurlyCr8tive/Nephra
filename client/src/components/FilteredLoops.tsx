import { Link } from "wouter";
import { sortForToday, type LoopCategory } from "@shared/open-loops";
import { useOpenLoops } from "@/hooks/useOpenLoops";
import { OpenLoopItem } from "@/components/OpenLoopItem";

// Active open loops limited to some categories, for the section hubs.
export function FilteredLoops({ categories, heading, empty }: { categories: LoopCategory[]; heading: string; empty: string }) {
  const { loops, isLoading, error } = useOpenLoops();
  if (isLoading || error) return null;
  const items = sortForToday(loops.filter((l) => categories.includes(l.category as LoopCategory)));

  return (
    <section aria-label={heading} className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold text-neutral-900">{heading}</h2>
        <Link href="/loops" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          {items.length ? "Manage" : "Add one"}
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-neutral-600">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.slice(0, 5).map((l) => <OpenLoopItem key={l.id} loop={l} compact />)}
        </ul>
      )}
    </section>
  );
}
