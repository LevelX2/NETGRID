import { expect, it } from "vitest";
import { currentMaintenanceRepairEffectFacts } from "../../../packages/ai/src/actions/maintenance-repair-effect-facts";
import { getLegalActions } from "../../../packages/engine/src/index";
import { nativeInput, overhaulFixture } from "./fixture";

it.each([
  [652, 3],
  [626, 2],
])(
  "binds the actual canonical operation source to target %s's printed payment %s",
  (id, printed) => {
    const f = overhaulFixture(id),
      input = nativeInput(f.state, "corp"),
      action = input.legalActions.find(
        (a) => a.type === "play_operation" && a.source === f.source,
      )!;
    expect(action).toBeDefined();
    const facts = currentMaintenanceRepairEffectFacts(input, action);
    expect(facts).toMatchObject({
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 669,
      sourceEntersMaintenance: false,
      targetCredits: 1,
      cost: { credits: 1, clicks: 1 },
    });
    expect(
      facts?.targets.map((t) => ({
        id: t.card.instanceId,
        printed: t.printedCredits,
        payable: t.payableCredits,
      })),
    ).toEqual([{ id: f.target, printed, payable: 1 }]);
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
          if (c.instanceId === f.target) c.maintenance = false;
        }),
      );
    if (drift === "payment") action.costs[0]!.credits = 0;
    if (drift === "capability") action.payload!.cardImplementationAbilityId = 1;
    if (drift === "version") action.expiresAtStateVersion--;
    expect(currentMaintenanceRepairEffectFacts(input, action)).toBeUndefined();
  },
);
