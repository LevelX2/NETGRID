import { applyAction } from "@netgrid/engine";
import { setHostedOn } from "../../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  fortFixture,
  encounter,
  apply,
  offered,
  assertReplay,
} from "../../../../../tests/maintenance-window/fort-strength-relay/fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";

import { expect, it } from "vitest";
import { position } from "./fortdruck.test-support";

it("removes the host of the only breaker and the installer together at equal ICE coverage", () => {
  const { input, choose } = position(31);
  const choice = input.playerView.pendingChoice!;
  const rig = input.playerView.opponent.rig!;
  const breaker = rig.find((c) => c.subtypes?.includes("icebreaker"))!;
  const host = choice.options.find((o) => o.value === breaker.hostedOn)!;
  const quote = host.runnerProgramTrashQuote!;
  if (quote.status !== "complete") throw Error("missing projected rig");
  const lost = rig.filter(
    (c) => !quote.runnerRig.some((r) => r.instanceId === c.instanceId),
  );
  const installer = rig.find(c => c.definitionId === 287 && c.hostedOn === host.value)!;
  expect(lost.map((c) => c.instanceId).sort()).toEqual([
    host.value, breaker.instanceId, installer.instanceId,
  ].sort());
  expect(choice.options.some((o) => o.value === breaker.instanceId)).toBe(true);
  const { decision, action } = choose("corp.defend_servers");
  expect(action.choiceRequirements![0]!.optionIds).toContain(host.id);
  expect(decision.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [host.id],
  });
});

it.each([true, false])(
  "tracks actual host losses through the encounter and replay (hosted: %s)",
  (hosted) => {
    const f = fortFixture([281, 158, 287]);
    const [host, breaker, installer] = f.ids;
    if (hosted) {
      for (const id of [breaker!, installer!]) {
        setHostedOn(f.state, id, host!);
        f.state.runner.memoryUsed -= 1;
      }
    }
    const start = encounter(f);
    const state = apply(
      start,
      offered(start, "runner", (a) => a.type === "continue_run"),
    );
    resetResidentPlanPortfolioMemory();
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    const { action } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.heap).toContain(breaker);
    for (const id of [host, installer])
      expect(result.state.runner.heap.includes(id!)).toBe(hosted);
    assertReplay(state, result.state);
  },
);
