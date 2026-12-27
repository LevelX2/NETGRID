import type { FirstBloodProfile } from "./first-blood-facts";
import {
  publicity,
  flatline,
  opponentPublicity,
  runSensitiveIncome,
} from "./first-blood-paths";
import { runnerDirectives, corpDirectives } from "./first-blood-directives";
import { runnerStrategy } from "./first-blood-runner";
import { corpStrategy } from "./first-blood-corp";

export {
  FIRST_BLOOD_REVISION,
  analyzeFirstBlood,
  prepareFirstBlood,
  type FirstBloodProfile,
  type FirstBloodRules,
} from "./first-blood-facts";
export {
  selectionChance,
  runIncomeAtRisk,
  publicityFinishWindow,
} from "./first-blood-paths";

type Facts = Omit<FirstBloodProfile, "binding">;

/** Partial explanations, never a promise of victory or a play recommendation. */
export function deriveFirstBloodPaths(facts: Facts) {
  const revision = "fb03-paths-v4";
  if (facts.side === "runner") {
    const directPublicity = publicity(facts);
    const conditional = opponentPublicity(facts);
    return {
      revision,
      side: facts.side,
      directPublicity,
      opponentPublicity: conditional,
      runSensitiveIncome: runSensitiveIncome(facts),
      ...runnerStrategy(facts, directPublicity, conditional),
      directives: runnerDirectives(facts.cards, directPublicity, conditional),
    } as const;
  }
  const paths = flatline(facts);
  return {
    revision,
    side: facts.side,
    ...paths,
    ...corpStrategy(facts, paths),
    directives: corpDirectives(paths),
  } as const;
}
