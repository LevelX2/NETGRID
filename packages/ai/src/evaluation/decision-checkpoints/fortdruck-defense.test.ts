import { expect, it } from "vitest";
import { position } from "./fortdruck.test-support";

it("does not claim a boost from an inactive target on an agenda-free HQ", () => {
  const { input, choose } = position(97);
  expect(input.playerView.own.gripOrHq.some((c) => c.type === "agenda")).toBe(
    false,
  );
  const support = input.legalActions.find(
    (a) => a.payload?.corpEncounterStrengthPreparationQuoteJson,
  )!;
  expect(
    JSON.parse(
      String(support.payload!.corpEncounterStrengthPreparationQuoteJson),
    ),
  ).toMatchObject({ complete: false, reason: "rezzed_target_required" });
  expect(choose("corp.defend_servers").action.type).toBe("decline_rez");
});
it("prepares the swap on HQ while the Runner lacks sentry coverage and HQ holds match point", () => {
  const { input, choose } = position(71);
  const source = input.playerView.servers.find((s) => s.id === "hq")!.root
    .find((card) => card.definitionId === 709)!;
  const rez = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === source.instanceId,
  )!;
  expect(rez).toBeDefined();
  expect(choose("corp.defend_servers").action.actionId).toBe(rez.actionId);
});
