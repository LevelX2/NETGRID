import { expect, it } from "vitest";
import { currentMaintenanceRepairEffectFacts } from "../../../packages/ai/src/actions/maintenance-repair-effect-facts";
import { getLegalActions } from "../../../packages/engine/src/index";
import { nativeInput, overhaulFixture } from "./fixture";

it.each([
  [674, 2],
  [671, 2],
])(
  "binds the actual canonical operation source to target %s's printed payment %s",
  (id, printed) => {
    const f = overhaulFixture(id);
    f.state.corp.credits = 0;
    const input = nativeInput(f.state, "corp"),
      action = input.legalActions.find(
        (a) => a.type === "play_operation" && a.source === f.source,
      )!;
    expect(action).toBeDefined();
    const facts = currentMaintenanceRepairEffectFacts(input, action);
    expect(facts).toMatchObject({
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 669,
      sourceEntersMaintenance: false,
      targetCredits: 0,
      cost: { credits: 0, clicks: 1 },
    });
    expect(
      facts?.targets.map((t) => ({
        id: t.card.instanceId,
        printed: t.printedCredits,
        payable: t.payableCredits,
      })),
    ).toEqual([{ id: f.target, printed, payable: 0 }]);
    expect(
      getLegalActions(f.state, "corp").find(
        (a) => a.actionId === action.actionId,
      )?.abilityRef,
    ).toEqual(action.abilityRef);
  },
);
it.each(["source", "target", "payment", "capability", "version"])(
  "does not certify the operation after %s drift",
  (drift) => {
    const f = overhaulFixture(),
      input = nativeInput(f.state, "corp"),
      action = input.legalActions.find(
        (a) => a.type === "play_operation" && a.source === f.source,
      )!;
    if (drift === "source")
      input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.filter(
        (c) => c.instanceId !== f.source,
      );
    if (drift === "target")
      input.playerView.servers.forEach((s) =>
        s.root.forEach((c) => {
          if (c.instanceId === f.target) delete c.maintenance;
        }),
      );
    if (drift === "payment") action.costs[0]!.credits = 1;
    if (drift === "capability") action.payload!.cardImplementationAbilityId = 1;
    if (drift === "version") action.expiresAtStateVersion--;
    expect(currentMaintenanceRepairEffectFacts(input, action)).toBeUndefined();
  },
);
