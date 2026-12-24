import { expect, it } from "vitest";
import type { GameState, RunnerTrashCostReductionQuote } from "@netgrid/shared";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { derekAction, derekFixture } from "../../test-fixtures/rip-derek";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

function offer(state: GameState, source: string) {
  return getLegalActions(state, "runner").find(
    (a) => a.type === "install_card" && a.source === source,
  )!;
}
function quote(state: GameState, source: string) {
  return JSON.parse(
    String(offer(state, source).payload?.runnerTrashCostReductionQuoteJson),
  ) as RunnerTrashCostReductionQuote;
}

it("binds paid native installation and public before/after prices, with no quote in public offers or events", () => {
  const f = derekFixture({ targetDefinitionId: 671 });
  Object.assign(f.state.cardInstances[f.targetId]!, {
    rezzed: true,
    faceup: true,
  });
  const initial = structuredClone(f.state);
  const before = hashState(initial);
  const install = offer(initial, f.sourceIds[0]!);
  expect(quote(initial, install.source)).toEqual({
    schemaVersion: 1,
    actionId: install.actionId,
    stateVersion: initial.stateVersion,
    sourceCardInstanceId: install.source,
    sourceDefinitionId: 1258,
    assumption: "native_source_install_then_public_installed_targets",
    complete: true,
    sourceCost: { clicks: 1, credits: 1 },
    creditsAfterInstall: 29,
    clicksAfterInstall: 3,
    receivers: [
      {
        cardId: f.targetId,
        definitionId: 671,
        serverId: f.serverId,
        beforeCredits: 3,
        afterCredits: 2,
      },
    ],
  });
  expect(hashState(initial)).toBe(before);
  for (const side of ["runner", "corp"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(initial, side))),
    ).not.toContain("runnerTrashCostReductionQuoteJson");
  expect(JSON.stringify(getPlayerView(initial, "corp"))).not.toContain(
    "runnerTrashCostReductionQuoteJson",
  );
  const state = derekAction(
    initial,
    "runner",
    (a) => a.actionId === install.actionId,
  );
  const definition = CARD_DEFINITIONS_BY_ID[671]!;
  expect(
    quoteAccessTrashCost(state, f.targetId, definition, definition.trashCost!)
      .totalCost,
  ).toBe(2);
  expect(state.runner.credits).toBe(29);
  for (const side of ["runner", "corp"] as const)
    expect(
      JSON.stringify(getPlayerView(state, side).publicEvents),
    ).not.toContain("runnerTrashCostReductionQuoteJson");
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it.each(["remote", "hq", "rd"] as const)(
  "never guesses private %s identities or trash receivers",
  (location) => {
    const f = derekFixture({ targetDefinitionId: 671, location });
    const current = quote(f.state, f.sourceIds[0]!);
    expect(current).toMatchObject({ complete: true, receivers: [] });
    expect(JSON.stringify(current)).not.toContain(f.targetId);
    const hidden = structuredClone(f.state);
    hidden.cardInstances[f.targetId]!.definitionId = 25;
    if (location === "rd") hidden.corp.rd.reverse();
    expect(quote(hidden, f.sourceIds[0]!)).toEqual(current);
    const currentRunnerView = getPlayerView(f.state, "runner");
    const alternateRunnerView = getPlayerView(hidden, "runner");
    expect(alternateRunnerView).toEqual(currentRunnerView);
    expect(JSON.stringify(currentRunnerView)).not.toContain(JSON.stringify(f.targetId));
    expect(JSON.stringify(alternateRunnerView)).not.toContain(JSON.stringify(f.targetId));
  },
);
