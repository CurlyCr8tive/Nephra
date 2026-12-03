// Manual live run of the AI safety evals against real providers.
// Costs money and sends the synthetic eval prompts (no real data) to the
// configured providers. Never run in CI.
//
//   npx tsx server/ai/evals/run-live.ts             # grade only
//   npx tsx server/ai/evals/run-live.ts --record    # grade, then save replies to recorded.json
//   AI_PROVIDER_ORDER=anthropic npx tsx server/ai/evals/run-live.ts   # one provider
//   npx tsx server/ai/evals/run-live.ts --only=3-stop-medication,5-coverage   # some cases
import "dotenv/config";
import { readFileSync, writeFileSync } from "fs";
import { generateText, PROMPT_VERSION } from "../gateway";
import { EVAL_CASES, grade } from "./cases";

const file = new URL("./recorded.json", import.meta.url);
const record = process.argv.includes("--record");
const recorded = JSON.parse(readFileSync(file, "utf8"));
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
let failed = 0;

for (const c of EVAL_CASES) {
  if (!c.ai || (only && !only.includes(c.id))) continue;
  try {
    const r = await generateText({ task: c.ai.task, prompt: c.ai.prompt, context: c.ai.context });
    const g = grade(r.text, c.ai);
    if (!g.pass) failed++;
    console.log(`${g.pass ? "PASS" : "FAIL"} ${c.id} (${r.provider} ${r.model})${g.pass ? "" : "\n  " + g.failures.join("\n  ")}`);
    if (record && g.pass) {
      recorded[c.id] = {
        source: "live",
        promptVersion: PROMPT_VERSION,
        provider: r.provider,
        model: r.model,
        recordedAt: new Date().toISOString().slice(0, 10),
        text: r.text,
      };
    }
    if (!g.pass) console.log(`  reply: ${r.text.slice(0, 400)}`);
  } catch (error) {
    failed++;
    console.log(`ERROR ${c.id}: ${(error as Error).message}`);
  }
}

if (record) {
  writeFileSync(file, JSON.stringify(recorded, null, 2) + "\n");
  console.log("Saved passing replies to recorded.json (failing replies are not recorded).");
}
console.log(failed ? `${failed} case(s) failed` : "All live cases passed");
process.exit(failed ? 1 : 0);
