import { expect, it } from "vitest";
import type { CorpTrashProtectionQuote, GameState } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
} from "../../index";
import {
  prepareCentralTax,
  TARGET,
  apply,
} from "../../test-fixtures/central-trash-tax";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
const targetBase = CARD_DEFINITIONS_BY_ID[TARGET]!.trashCost!;
const offer = (
  state: GameState,
  source: string,
  type: "install_card" | "rez_card",
  server = "hq",
) =>
  getLegalActions(state, "corp").find(
    (a) =>
      a.type === type && a.source === source && a.payload?.serverId === server,
  )!;
const quote = (action: ReturnType<typeof offer>) =>
  JSON.parse(
    String(action.payload?.corpTrashProtectionQuoteJson),
  ) as CorpTrashProtectionQuote;
it("recomputes prices after native paid preparation, binds identity, and keeps private receivers out of public offers", () => {
  const f = prepareCentralTax("hq", { rezzed: false });
  let state = f.initial;
  const before = hashState(state);
  const install = offer(state, f.sources[0]!, "install_card");
  const q = quote(install);
  expect(q).toMatchObject({
    complete: true,
    assumption: "same_fort_after_paid_install_and_rez",
    actionId: install.actionId,
    stateVersion: state.stateVersion,
    sourceId: f.sources[0],
    currentCredits: 0,
    currentClicks: 1,
    remainingRezCredits: 1,
    receivers: expect.arrayContaining([
      expect.objectContaining({
        cardId: f.target,
        beforeCredits: targetBase,
        afterCredits: targetBase + 2,
      }),
      expect.objectContaining({
        cardId: f.sources[0],
        beforeCredits: 2,
        afterCredits: 4,
      }),
    ]),
  });
  expect(hashState(state)).toBe(before);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
  ).not.toContain("corpTrashProtectionQuoteJson");
  expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
    f.target,
  );
  const cash = state.corp.credits,
    clicks = state.corp.clicks;
  state = apply(state, "corp", (a) => a.actionId === install.actionId);
  const rez = getLegalActions(state, "corp").find(
    (a) => a.type === "rez_card" && a.source === f.sources[0],
  )!;
  expect(quote(rez)).toMatchObject({
    complete: true,
    currentCredits: 1,
    currentClicks: 0,
    remainingRezCredits: 0,
  });
  state = apply(state, "corp", (a) => a.actionId === rez.actionId);
  expect(state.corp.credits).toBe(cash - 1);
  expect(state.corp.clicks).toBe(clicks - 1);
  const d =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[f.target]!.definitionId]!;
  expect(quoteAccessTrashCost(state, f.target, d, d.trashCost!).totalCost).toBe(
    targetBase + 2,
  );
  const runnerAfter = getPlayerView(state, "runner");
  const delivered = JSON.stringify(runnerAfter);
  expect(delivered).not.toContain(JSON.stringify(f.target));
  expect(delivered).not.toContain("corpTrashProtectionQuoteJson");
  for (const side of ["corp", "runner"] as const)
    expect(
      JSON.stringify(getPlayerView(state, side).publicEvents),
    ).not.toContain("corpTrashProtectionQuoteJson");
});
it("marks unknown or unfunded preparation without guessed prices and never reads hidden R&D contents", () => {
  const f = prepareCentralTax("rd", { rezzed: false });
  const a = offer(f.initial, f.sources[0]!, "install_card", "rd");
  expect(quote(a)).toMatchObject({ complete: true, storedRd: "unknown" });
  expect(JSON.stringify(quote(a))).not.toContain(f.target);
  const changed = structuredClone(f.initial);
  changed.corp.rd.reverse();
  changed.cardInstances[f.target]!.definitionId = 578;
  expect(quote(offer(changed, f.sources[0]!, "install_card", "rd"))).toEqual(
    quote(a),
  );
  changed.corp.credits = 0;
  const unfunded = quote(offer(changed, f.sources[0]!, "install_card", "rd"));
  expect(unfunded).toMatchObject({ complete: false, reason: "rez_not_funded" });
  expect(unfunded).not.toHaveProperty("receivers");
  expect(unfunded).not.toHaveProperty("remainingRezCredits");
});
