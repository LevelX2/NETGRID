import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  nativeInput,
  apply,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  fixture,
  install,
  moveRunnerCardCopyToGrip,
  swaps,
} from "../../../../../tests/maintenance-window/kestrel-m-2/fixture";
import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { currentRunnerProgramSwapInstallProjection } from "../../actions/runner-program-swap-facts";
import { projectRunnerRigForKnownPath } from "../rig-coverage/projected-rig-path";
import { runnerProgramSwapDevelopments } from "./program-swap-development";

it.each([0, 1])(
  "re-quotes the program swap's after board with %i public strain",
  (strain) => {
    const f = fixture(257, 711, "Quandary");
    let s = f.state;
    for (const id of [143, 226])
      s = install(s, moveRunnerCardCopyToGrip(s, id));
    const diagnosis = addInstalledRunnerProgramForTest(
      s,
      713,
      "swap-condition",
    );
    s.runner.memoryUsed += 1;
    expect(s.runner.memoryUsed).toBe(6);
    s.cardInstances[f.ice]!.faceup = true;
    s.cardInstances[f.ice]!.rezzed = true;
    s.cardInstances[f.ice]!.counters = { strain };
    expect(validateGameState(s).ok).toBe(true);
    const input = nativeInput(s, "runner");
    const actual = swaps(s, f.source).find(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.secondTargetCardId === f.target &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    );
    if (!actual) throw Error("missing native swap");
    const action = input.legalActions.find(
      (a) => a.actionId === actual.actionId,
    )!;
    const model = currentRunnerProgramSwapInstallProjection(input, action);
    if (!model) throw Error("missing native swap projection");
    const before = input.playerView.servers.find((fort) => fort.id === "hq")
      ?.ice[0]?.effectiveRunQuote?.conditionalIcebreakerStrength;
    expect(before?.sourceCardInstanceIds).toEqual([diagnosis]);
    expect(
      before?.contributions.some((c) => c.targetCardInstanceId === f.target),
    ).toBe(false);
    const theory = projectRunnerRigForKnownPath(input, model.rigAfter);
    if (theory.status !== "complete") throw Error(theory.reason);
    const projected = theory.input.playerView.servers.find(
      (fort) => fort.id === "hq",
    )?.ice[0]?.effectiveRunQuote?.conditionalIcebreakerStrength;
    expect(
      projected?.contributions.find((c) => c.targetCardInstanceId === f.target)
        ?.amount ?? 0,
    ).toBe(strain ? 2 : 0);
    expect(
      runnerProgramSwapDevelopments(input).some((x) =>
        x.actionIds?.includes(action.actionId),
      ),
    ).toBe(true);
    const after = apply(s, actual);
    expect(after.runner.rig.programs).toContain(f.target);
    expect(after.runner.rig.programs).not.toContain(f.returned);
    expect(after.runner.credits).toBe(s.runner.credits - model.cost);
    const live = getPlayerView(after, "runner").servers.find(
      (fort) => fort.id === "hq",
    )?.ice[0]?.effectiveRunQuote?.conditionalIcebreakerStrength;
    expect(live?.contributions).toEqual(projected?.contributions);
    const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
    expect(replay).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  },
);
