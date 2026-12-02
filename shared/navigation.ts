// The six top-level destinations. Existing pages keep their own URLs and are
// grouped under a section so the bottom navigation highlights the right one.

export interface NavSection {
  id: "today" | "health" | "insights" | "care" | "access" | "support";
  label: string;
  href: string;
  icon: string; // Material Icons name
  description: string;
  /** Path prefixes (beyond href) that belong to this section. */
  includes: string[];
}

export const NAV_SECTIONS: NavSection[] = [
  { id: "today", label: "Today", href: "/today", icon: "wb_sunny",
    description: "What needs attention now", includes: ["/dashboard"] },
  { id: "health", label: "My Health", href: "/health", icon: "monitor_heart",
    description: "Readings, medications, transplant, documents",
    includes: ["/track", "/log", "/log-history", "/transplant", "/documents"] },
  { id: "insights", label: "Insights", href: "/insights", icon: "insights",
    description: "Trends and patterns in your records", includes: ["/trends"] },
  { id: "care", label: "Care", href: "/care", icon: "medical_services",
    description: "Appointments, your care team, follow-ups", includes: ["/loops", "/chat"] },
  { id: "access", label: "Access", href: "/access", icon: "verified_user",
    description: "Insurance, coverage, and paperwork", includes: [] },
  { id: "support", label: "Support", href: "/support", icon: "favorite",
    description: "Journal, check-ins, learning, crisis help", includes: ["/journal", "/education"] },
];

/** The section a path belongs to, or null (e.g. /profile). */
export function sectionForPath(path: string): NavSection["id"] | null {
  const clean = (path.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (clean === "/") return "today";
  for (const s of NAV_SECTIONS) {
    for (const p of [s.href, ...s.includes]) {
      if (clean === p || clean.startsWith(p + "/")) return s.id;
    }
  }
  return null;
}
