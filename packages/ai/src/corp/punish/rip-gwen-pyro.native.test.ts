import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  gwenFixture,
  gwenCorpDeck,
} from "../../../../../tests/cards/gwen-pyro/fixture";
it("compares the real taxed funding route with paying to return Gwen before later operations", () => {
  const f = gwenFixture({ credits: 6 });
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "gwen-native",
      side: "corp",
      cards: gwenCorpDeck,
    },
  });
  const d = chooseAiAction(input);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const legal = getLegalActions(f.state, "corp");
  const sale = legal.find(
    (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 5,
  )!;
  const buyback = legal.find(
    (a) =>
      a.source === f.gwen &&
      a.payload?.abilityKind === "corp_return_installed_runner_resource",
  )!;
  expect([sale.actionId, buyback.actionId]).toContain(d.actionId);
  const sold = apply(f.state, "corp", (a) => a.actionId === sale.actionId);
  const returned = apply(
    f.state,
    "corp",
    (a) => a.actionId === buyback.actionId,
  );
  expect(sold.corp.credits).toBe(13);
  expect(returned.corp.credits).toBe(0);
  expect(returned.runner.grip).toContain(f.gwen);
  for (const s of [sold, returned])
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});
