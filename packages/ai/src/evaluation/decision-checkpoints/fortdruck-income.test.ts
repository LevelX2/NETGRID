import { expect, it } from "vitest";
import { position } from "./fortdruck.test-support";

it("places the recurring node without displacing the next agenda from the scoring fort", () => {
  const { input, choose } = position(42);
  const options = input.playerView.pendingChoice!.options;
  const node = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 671,
  )!;
  const alternative = options.find(
    (o) => o.value === node.instanceId && o.metadata?.targetServerId === "r1",
  );
  expect(alternative).toBeDefined();
  const selected = options.find(
    (o) =>
      o.value === node.instanceId &&
      o.metadata?.targetServerId === "new_remote",
  )!;
  expect(
    choose("corp.hand_and_agenda_management").decision.selectedChoices
      ?.selectedOptionIds,
  ).toEqual([selected.id]);
});

it("retains the stronger defensive installation while admitting the break-even rez", () => {
  const { input, choose } = position(89);
  const node = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.definitionId === 671)!;
  const rez = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === node.instanceId,
  )!;
  expect(rez).toBeDefined();
  const { plan, action } = choose("corp.defend_servers");
  expect(action).toMatchObject({
    type: "install_card",
    payload: { serverId: rez.payload?.serverId },
  });
  expect(
    plan.turnPlanning?.heads.some((h) => h.actionId === rez.actionId),
  ).toBe(true);
});
