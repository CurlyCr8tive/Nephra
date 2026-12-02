// Chooses the single suggested next step for the Today view. Deterministic and
// gentle: no streaks, no guilt, at most one suggestion.

import { isOverdue, sortForToday, type LoopLike } from "./open-loops";

export interface TodayInput {
  loops: (LoopLike & { title: string })[];
  lastReadingAt?: string | Date | null;
  now?: Date;
}

export interface NextStep {
  kind: "follow-up" | "log" | "rest";
  title: string;
  detail: string;
  href: string;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function chooseNextStep({ loops, lastReadingAt, now = new Date() }: TodayInput): NextStep {
  const overdue = sortForToday(loops, now).filter((l) => isOverdue(l, now));
  if (overdue.length > 0) {
    const more = overdue.length - 1;
    return {
      kind: "follow-up",
      title: `Follow up: ${overdue[0].title}`,
      detail: more > 0 ? `This follow-up date has passed. ${more} more ${more === 1 ? "is" : "are"} also past due.` : "This follow-up date has passed.",
      href: "/loops",
    };
  }

  const last = lastReadingAt ? new Date(lastReadingAt) : null;
  if (!last || !Number.isFinite(last.getTime()) || !sameLocalDay(last, now)) {
    return {
      kind: "log",
      title: "Log today's readings",
      detail: "A quick check-in helps you and your care team see how you're doing.",
      href: "/track?tab=log",
    };
  }

  return {
    kind: "rest",
    title: "You're caught up for today",
    detail: "Nothing needs your attention right now.",
    href: "/today",
  };
}
