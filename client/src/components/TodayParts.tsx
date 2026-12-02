import { Link } from "wouter";
import { ENERGY_MODES, type EnergyMode } from "@shared/schema";
import { chooseNextStep } from "@shared/today";
import { useOpenLoops } from "@/hooks/useOpenLoops";
import { useEnergyMode, ENERGY_MODE_LABELS } from "@/hooks/useEnergyMode";

/** One suggested next step. Never more than one, never guilt-based. */
export function NextStepCard({ lastReadingAt }: { lastReadingAt: string | Date | null }) {
  const { loops, isLoading } = useOpenLoops();
  if (isLoading) return null;
  const step = chooseNextStep({ loops, lastReadingAt });
  const tone =
    step.kind === "follow-up"
      ? "border-amber-200 bg-amber-50"
      : step.kind === "log"
        ? "border-sky-200 bg-sky-50"
        : "border-emerald-200 bg-emerald-50";

  return (
    <section aria-labelledby="next-step-heading" className={`mb-4 rounded-lg border p-4 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-600">Suggested next step</p>
      <h2 id="next-step-heading" className="mt-1 font-semibold text-neutral-900">{step.title}</h2>
      <p className="mt-1 text-sm text-neutral-700">{step.detail}</p>
      {step.kind !== "rest" && (
        <Link href={step.href}
          className="mt-3 inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-white hover:opacity-90">
          {step.kind === "follow-up" ? "Open follow-ups" : "Log now"}
        </Link>
      )}
    </section>
  );
}

/** Essential / Standard / Detailed switch. Saved to the user's account. */
export function EnergyModePicker() {
  const { mode, setMode } = useEnergyMode();
  return (
    <fieldset className="mb-4">
      <legend className="mb-1.5 text-sm text-neutral-600">How much do you want to see today?</legend>
      <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1">
        {ENERGY_MODES.map((m: EnergyMode) => {
          const selected = m === mode;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={selected}
              title={ENERGY_MODE_LABELS[m].hint}
              onClick={() => !selected && setMode.mutate(m)}
              className={`min-h-11 rounded-md px-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                selected ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {ENERGY_MODE_LABELS[m].label}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-neutral-500">{ENERGY_MODE_LABELS[mode].hint}</p>
    </fieldset>
  );
}
