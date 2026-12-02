import type { ReactNode } from "react";
import { Link } from "wouter";
import Header from "@/components/Header";
import BottomNavigation from "@/components/BottomNavigation";

// Shared frame for the section hub pages (My Health, Insights, Care, Access, Support).

export function SectionPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header title={title} />
      <main className="flex-grow pb-24 pt-20">
        <div className="space-y-4 px-4 py-4">
          {intro && <p className="text-sm text-neutral-600">{intro}</p>}
          {children}
        </div>
      </main>
      <BottomNavigation />
    </div>
  );
}

export interface HubLink {
  href: string;
  icon: string;
  title: string;
  description: string;
}

export function HubLinks({ links, heading }: { links: HubLink[]; heading?: string }) {
  return (
    <section aria-label={heading}>
      {heading && <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">{heading}</h2>}
      <ul className="divide-y divide-neutral-100 overflow-hidden rounded-lg border border-neutral-200 bg-white">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              <span className="material-icons text-primary" aria-hidden>{l.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-neutral-900">{l.title}</span>
                <span className="block text-sm text-neutral-600">{l.description}</span>
              </span>
              <span className="material-icons text-neutral-400" aria-hidden>chevron_right</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CrisisResources() {
  return (
    <section aria-labelledby="crisis-heading" className="rounded-lg border border-rose-200 bg-rose-50 p-4">
      <h2 id="crisis-heading" className="font-semibold text-rose-900">Need help right now?</h2>
      <p className="mt-1 text-sm text-rose-900">
        If you're thinking about hurting yourself, call or text 988 to reach the Suicide &amp; Crisis Lifeline.
        For a medical emergency, call 911.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="tel:988" className="inline-flex min-h-11 items-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white hover:bg-rose-800">Call 988</a>
        <a href="sms:988" className="inline-flex min-h-11 items-center rounded-md border border-rose-300 bg-white px-4 text-sm font-medium text-rose-900">Text 988</a>
        <a href="tel:911" className="inline-flex min-h-11 items-center rounded-md border border-rose-300 bg-white px-4 text-sm font-medium text-rose-900">Call 911</a>
      </div>
    </section>
  );
}
