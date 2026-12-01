import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildCorpVirusPressureSignals } from "../../../packages/ai/src/corp/virus-pressure/virus-pressure-signals";
import { exactHq, input } from "../repair-reactive-group/ai-fixture";
import { fixture, offer, trimRd } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);

it("classifies local purge/draw routes under the Virus owner even when the remaining draw horizon rejects them", () => {
  const f = fixture();
  exactHq(f.state, [f.source]);
  trimRd(f.state, 2);
  f.state.corp.clicks = 1;
  f.state.purgeableRunnerVirusCounters = { corp: { pipe: 5 } };
  const i = input(f.state, "corp");
  expect(
    buildCorpVirusPressureSignals(i).every(
      (s) =>
        s.actionId !==
        i.legalActions.find(
          (a) =>
            a.source === f.source && a.payload?.virusLocationKind === "corp",
        )!.actionId,
    ),
  ).toBe(true);
  const d = chooseCorpAction(i);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const a = offer(f.state, "corp", (a) => a.actionId === d.actionId);
  expect(a.source).not.toBe(f.source);
});
