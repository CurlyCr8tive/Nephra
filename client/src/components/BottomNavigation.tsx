import { Link, useLocation } from "wouter";
import { NAV_SECTIONS, sectionForPath } from "@shared/navigation";

// Six destinations: Today, My Health, Insights, Care, Access, Support.
// Existing pages keep their URLs; sectionForPath decides which tab is highlighted.
export function BottomNavigation() {
  const [location] = useLocation();
  const current = sectionForPath(location);

  return (
    <nav
      aria-label="Main"
      className="bg-white shadow-lg fixed bottom-0 left-0 right-0 z-10 border-t border-neutral-200 safe-area-inset-bottom"
    >
      <ul className="flex justify-around">
        {NAV_SECTIONS.map((s) => {
          const active = current === s.id;
          return (
            <li key={s.id} className="flex-1 min-w-0">
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                data-testid={`nav-${s.id}`}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-0.5 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                  active ? "text-primary" : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <span className="material-icons text-2xl leading-none" aria-hidden>
                  {s.icon}
                </span>
                <span className={`text-[11px] leading-tight text-center ${active ? "font-semibold" : ""}`}>
                  {s.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default BottomNavigation;
