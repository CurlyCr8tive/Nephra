// Pure helpers for open loops, shared by the client and tests.

export type LoopStatus = "open" | "waiting" | "resolved" | "dropped";
export type LoopCategory = "medical" | "access" | "admin" | "caregiver" | "personal";

export interface LoopLike {
  id: number;
  status: string;
  dueDate?: string | Date | null;
  updatedAt?: string | Date | null;
}

export const CATEGORY_LABELS: Record<LoopCategory, string> = {
  medical: "Medical",
  access: "Insurance & coverage",
  admin: "Paperwork",
  caregiver: "Caregiving",
  personal: "Personal",
};

export const STATUS_LABELS: Record<LoopStatus, string> = {
  open: "To do",
  waiting: "Waiting on someone",
  resolved: "Resolved",
  dropped: "No longer needed",
};

export function isActive(loop: Pick<LoopLike, "status">): boolean {
  return loop.status === "open" || loop.status === "waiting";
}

function time(d: string | Date | null | undefined): number | null {
  if (!d) return null;
  const t = new Date(d).getTime();
  return Number.isFinite(t) ? t : null;
}

/** Due before the start of today (local time) and still active. */
export function isOverdue(loop: LoopLike, now: Date = new Date()): boolean {
  const due = time(loop.dueDate);
  if (due === null || !isActive(loop)) return false;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return due < startOfToday;
}

/**
 * Order for the Today view: overdue first, then by nearest due date,
 * then undated loops by most recently updated.
 */
export function sortForToday<T extends LoopLike>(loops: T[], now: Date = new Date()): T[] {
  return loops
    .filter(isActive)
    .slice()
    .sort((a, b) => {
      const ao = isOverdue(a, now) ? 0 : 1;
      const bo = isOverdue(b, now) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      const ad = time(a.dueDate);
      const bd = time(b.dueDate);
      if (ad !== null && bd !== null && ad !== bd) return ad - bd;
      if (ad !== null && bd === null) return -1;
      if (ad === null && bd !== null) return 1;
      return (time(b.updatedAt) ?? 0) - (time(a.updatedAt) ?? 0);
    });
}
