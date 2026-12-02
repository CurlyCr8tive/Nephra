// Hub pages for the six-section navigation. They group existing pages rather
// than replacing them; every link goes to a page that already exists.

import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useKSLSFromMetrics } from "@/hooks/useKSLS";
import { KSLSCompact } from "@/components/KSLSCard";
import { EnhancedTrendAnalysis } from "@/components/EnhancedTrendAnalysis";
import EmotionalCheckInCard from "@/components/EmotionalCheckInCard";
import { FilteredLoops } from "@/components/FilteredLoops";
import { SectionPage, HubLinks, CrisisResources } from "@/components/SectionPage";

export function MyHealthPage() {
  return (
    <SectionPage title="My Health" intro="Your readings, medications, transplant journey, and records.">
      <HubLinks
        links={[
          { href: "/track?tab=log", icon: "add_circle", title: "Log readings", description: "Blood pressure, fluids, symptoms" },
          { href: "/log-history", icon: "history", title: "Log history", description: "Everything you've recorded" },
          { href: "/track?tab=medications", icon: "medication", title: "Medications", description: "Your medication list and reminders" },
          { href: "/transplant", icon: "map", title: "Transplant roadmap", description: "Steps and your progress" },
          { href: "/documents", icon: "description", title: "Medical documents", description: "Lab reports and records you've uploaded" },
        ]}
      />
    </SectionPage>
  );
}

export function InsightsPage() {
  const { user } = useAuth();
  const { data: ksls } = useKSLSFromMetrics(user?.id);
  return (
    <SectionPage
      title="Insights"
      intro="Trends from what you've logged. These describe your records; they aren't a diagnosis. Bring questions to your care team."
    >
      {ksls && <KSLSCompact result={ksls.result} />}
      <EnhancedTrendAnalysis />
      <HubLinks links={[{ href: "/track?tab=analytics", icon: "show_chart", title: "Detailed charts", description: "Each measurement over 7, 30, or 90 days" }]} />
    </SectionPage>
  );
}

export function CarePage() {
  const { user } = useAuth();
  const team = [
    { role: "Nephrologist", name: user?.nephrologist },
    { role: "Primary care", name: user?.primaryCareProvider },
    { role: "Transplant center", name: user?.transplantCenter },
    { role: "Transplant coordinator", name: user?.transplantCoordinator, phone: user?.transplantCoordinatorPhone },
  ].filter((m) => m.name);

  return (
    <SectionPage title="Care" intro="Appointments, your care team, and the follow-ups you're tracking.">
      <FilteredLoops categories={["medical", "caregiver"]} heading="Medical follow-ups"
        empty="No medical follow-ups open. Track referrals, test results, and callbacks here." />
      <section aria-labelledby="team-heading" className="rounded-lg border border-neutral-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="team-heading" className="font-semibold text-neutral-900">Care team</h2>
          <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Edit</Link>
        </div>
        {team.length === 0 ? (
          <p className="text-sm text-neutral-600">Add your care team in your profile so it's here when you need it.</p>
        ) : (
          <dl className="space-y-2 text-sm">
            {team.map((m) => (
              <div key={m.role}>
                <dt className="text-neutral-500">{m.role}</dt>
                <dd className="text-neutral-900">
                  {m.name}
                  {m.phone && <> · <a className="text-primary underline" href={`tel:${m.phone}`}>{m.phone}</a></>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <HubLinks
        links={[
          { href: "/track?tab=calendar", icon: "event", title: "Appointments", description: "Schedule and reminders" },
          { href: "/chat", icon: "chat", title: "Ask a question", description: "Plain-language answers about kidney health" },
        ]}
      />
    </SectionPage>
  );
}

export function AccessPage() {
  const { user } = useAuth();
  return (
    <SectionPage
      title="Access"
      intro="Insurance, coverage, and paperwork: the things that keep care within reach. This section is new and will grow."
    >
      <FilteredLoops categories={["access", "admin"]} heading="Coverage and paperwork"
        empty="Nothing open. Track renewals, prior authorizations, applications, and forms here." />
      <section aria-labelledby="coverage-heading" className="rounded-lg border border-neutral-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="coverage-heading" className="font-semibold text-neutral-900">Insurance on file</h2>
          <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Edit</Link>
        </div>
        {user?.insuranceProvider ? (
          <p className="text-sm text-neutral-900">
            {user.insuranceProvider}
            <span className="block text-neutral-500">
              {user.insurancePolicyNumber ? "Policy number saved in your profile" : "No policy number saved"}
            </span>
          </p>
        ) : (
          <p className="text-sm text-neutral-600">Add your insurance in your profile.</p>
        )}
      </section>
      <HubLinks links={[{ href: "/documents", icon: "folder", title: "Documents", description: "Letters, forms, and records you've uploaded" }]} />
    </SectionPage>
  );
}

export function SupportPage() {
  return (
    <SectionPage title="Support" intro="Ways to look after yourself, learn, and get help.">
      <EmotionalCheckInCard />
      <HubLinks
        links={[
          { href: "/journal", icon: "edit_note", title: "Journal", description: "Write about how you're doing" },
          { href: "/education", icon: "school", title: "Learn", description: "Kidney health articles and news" },
          { href: "/chat", icon: "chat", title: "Ask a question", description: "Plain-language answers about kidney health" },
        ]}
      />
      <CrisisResources />
    </SectionPage>
  );
}
