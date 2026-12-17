import {
  toolkitFixture,
  toolkitRunnerDeck,
} from "../programmers-toolkit/fixture";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { setCardCounterForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const softReset = 1209;
export const cloak = 223;
export const stealthBreaker = 1046;
export const softResetRunnerDeck = [
  ...toolkitRunnerDeck,
  { cardId: softReset, quantity: 1 },
  { cardId: cloak, quantity: 2 },
  { cardId: stealthBreaker, quantity: 1 },
];

export function softResetFixture({
  contest = false,
  credits = 2,
}: { contest?: boolean; credits?: number } = {}) {
  const f = toolkitFixture({ credits, pressure: contest, autoRepair: false });
  // Make both engines see the same existing install state; one breaker is
  // capable only if actual renewable stealth credits are available.
  f.state.cardInstances[f.first]!.definitionId = stealthBreaker;
  f.state.cardInstances[f.first]!.strengthModifier = 1;
  f.state.cardInstances[f.second]!.strengthModifier = -1;
  f.state.cardInstances[f.source]!.definitionId = 1188; // Misdirection: replenishes on run start, not at turn start.
  setCardCounterForTest(f.state, f.source, "bit", 0);

  const empty = addInstalledRunnerProgramForTest(f.state, cloak, "cloak-empty");
  const partly = addInstalledRunnerProgramForTest(
    f.state,
    cloak,
    "cloak-partly",
  );
  const full = addInstalledRunnerProgramForTest(f.state, cloak, "cloak-full");
  setCardCounterForTest(f.state, partly, "bit", contest ? 0 : 1);
  setCardCounterForTest(f.state, full, "bit", contest ? 0 : 3);
  setCardCounterForTest(f.state, f.first, "bit", 0);
  const nonStealth = contest
    ? undefined
    : addInstalledRunnerProgramForTest(f.state, 260, "nonstealth-recurrent");
  if (nonStealth) setCardCounterForTest(f.state, nonStealth, "bit", 0);
  f.state.runner.memoryLimit = 8;
  f.state.runner.memoryUsed = 7;
  const source = "runner-soft-reset-grip";
  f.state.runner.grip.push(source);
  f.state.cardInstances[source] = {
    instanceId: source,
    definitionId: softReset,
    faceup: false,
    rezzed: false,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return { ...f, empty, partly, full, nonStealth, resetSource: source };
}
