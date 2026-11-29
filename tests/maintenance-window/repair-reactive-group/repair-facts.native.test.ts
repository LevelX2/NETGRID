import { expect, it } from "vitest";
import { currentMaintenanceRepairEffectFacts } from "../../../packages/ai/src/actions/maintenance-repair-effect-facts";
import type {
  AiDecisionInput,
  GameState,
  LegalAction,
} from "../../../packages/shared/src/index";
import { input, pairFixture } from "./ai-fixture";
it("reads the exact normal Engine two-target printed-price repair with full AP, cash and source shutdown", () => {
  const f = pairFixture(),
    i = input(f.state),
    action = i.legalActions.find((a) => a.actionId === f.action.actionId)!;
  const q = currentMaintenanceRepairEffectFacts(i, action);
  expect(
    q,
    JSON.stringify({
      action,
      source: i.playerView.own.rig?.find((c) => c.instanceId === f.source),
      active: i.playerView.activeSide,
    }),
  ).toMatchObject({
    sourceCardInstanceId: f.source,
    sourceEntersMaintenance: true,
    targetCredits: 5,
    cost: { clicks: 1, credits: 5 },
  });
  expect(q!.targets.map((t) => t.card.instanceId)).toEqual(
    expect.arrayContaining([f.breaker, f.income]),
  );
});
const mutations: Array<[string, (i: AiDecisionInput, a: LegalAction) => void]> =
  [
    [
      "version",
      (_i, a) => {
        a.expiresAtStateVersion++;
      },
    ],
    [
      "side",
      (_i, a) => {
        a.side = "corp";
      },
    ],
    [
      "ability",
      (_i, a) => {
        a.payload!.cardImplementationAbilityId = 1;
      },
    ],
    [
      "price",
      (_i, a) => {
        a.costs[0]!.credits = 0;
      },
    ],
    [
      "source payment",
      (_i, a) => {
        a.costs[1]!.maintenanceSourceCardId = "foreign";
      },
    ],
    [
      "target no longer in maintenance",
      (i, a) => {
        Reflect.deleteProperty(
          i.playerView.own.rig!.find(
            (c) => c.instanceId === a.payload!.maintenanceRepairTargetId,
          )!,
          "maintenance",
        );
      },
    ],
  ];
it.each(mutations)("rejects changed current repair %s", (_name, mutate) => {
  const f = pairFixture(),
    i = input(f.state),
    action = i.legalActions.find((a) => a.actionId === f.action.actionId)!;
  mutate(i, action);
  expect(currentMaintenanceRepairEffectFacts(i, action)).toBeUndefined();
});
