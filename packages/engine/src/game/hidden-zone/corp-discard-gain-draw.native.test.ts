import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "../../index";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const clearanceExchange = 1321;

it("spends one action, discards privately before the gain and actual draw, and limits the source once per turn", () => {
  const f = corpDrawDiscardFixture({ source: clearanceExchange });
  const targets = exactCorpHand(f.state, [635, 628]);
  topCorpDraws(f.state, [684]);
  const before = f.state,
    drawn = before.corp.rd[0]!;
  let state = activateCorpDrawDiscard(before, f.sourceId);
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(
    new Set(state.pendingChoice?.options.map((option) => option.value)),
  ).toEqual(new Set(targets));
  expect(state.corp.rd[0]).toBe(drawn);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();

  state = applyChoices(state, "corp", [targets[1]!]);
  expect(state.corp.hq).toEqual([targets[0], drawn]);
  expect(state.cardInstances[targets[1]!]).toMatchObject({
    faceup: false,
    zone: { side: "corp", zone: "archives" },
  });
  expect(state.corp.credits).toBe(before.corp.credits + 2);
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    sourceDefinitionId: clearanceExchange,
    movedCount: 1,
    corpDiscardCreditsGained: 2,
  });
  expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
    targets[1]!,
  );
  expect(
    getLegalActions(state, "corp").some(
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === f.sourceId,
    ),
  ).toBe(false);
  assertCorpDiscardReplay(before, state);
  state = apply(state, "corp", (action) => action.type === "end_turn");
  state = apply(state, "runner", (action) => action.type === "end_turn");
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  expect(
    getLegalActions(state, "corp").some(
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === f.sourceId,
    ),
  ).toBe(true);
});

it("requires a hand card and defers the draw across the actual Investment Firm gain choice", () => {
  const f = corpDrawDiscardFixture({
    source: clearanceExchange,
    investmentFirm: true,
  });
  exactCorpHand(f.state, []);
  expect(
    getLegalActions(f.state, "corp").some(
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === f.sourceId,
    ),
  ).toBe(false);
  const [discard] = exactCorpHand(f.state, [628]);
  topCorpDraws(f.state, [684]);
  const before = f.state,
    drawn = before.corp.rd[0]!;
  let state = activateCorpDrawDiscard(before, f.sourceId);
  state = applyChoices(state, "corp", [discard!]);
  expect(state.corp.hq).toEqual([]);
  expect(state.corp.rd[0]).toBe(drawn);
  expect(state.corp.credits).toBe(before.corp.credits);
  expect(state.pendingCorpCreditGainReplacement?.continuation?.kind).toBe(
    "corp_discard_gain_draw",
  );
  state = applyChoices(state, "corp", ["redirect_0"]);
  expect(state.corp.credits).toBe(before.corp.credits + 2);
  expect(state.corp.hq).toEqual([drawn]);
  expect(state.pendingChoice).toBeUndefined();
  assertCorpDiscardReplay(before, state);
});
