import { candidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "../../runtime/corp-draw-action-facts";
import { printedCard } from "../../test-fixtures/printed-card.test-support";
import {
  getLegalActions,
  getPlayerView,
  createGameAfterSetup,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  assertReplay,
  offer,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";
import { grantSourceBoundActions } from "../../../../engine/src/game/engine-runtime-internal/turn-action-economy-runtime";
import { chooseCorpAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";

const corpDeck = {
  ...fixture.decks.corp,
  cards: [
    ...fixture.decks.corp.cards,
    { id: 7, quantity: 1 },
    { id: 29, quantity: 1 },
  ],
} as DeckDefinition;
const matches = new Set<string>();

afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function position(mode: "operation" | "recycle", rd: number) {
  const matchId = `hand-gross-${mode}-${rd}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    corpDeck,
    runnerDeck: fixture.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const setup = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(12)
    .withRunnerCredits(0)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 635)
    .withCorpRemoteRoot("r5", 7, 3)
    .withCorpRemoteRoot("r6", 29, 0, { rezzed: true, faceup: true });
  if (mode === "operation") setup.withCorpCardInHq(684);
  else setup.withCorpRemoteRoot("r3", 675, 0, { rezzed: true, faceup: true });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "score_agenda"),
  );
  state.corp.clicks = 1;
  trimRd(state, rd);
  for (const id of state.corp.archives) state.cardInstances[id]!.faceup = true;
  return state;
}

function select(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: corpDeck.id,
      cards: corpDeck.cards.map(({ id: cardId, quantity }) => ({
        cardId,
        quantity,
      })),
    },
  });
  const decision = chooseCorpAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, decision, input };
}

function resolveDrawChoices(state: GameState) {
  for (let count = 0; state.pendingChoice && count < 3; count++) {
    const { action, decision } = select(state);
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.pendingChoice).toBeUndefined();
  return state;
}

function nextMandatoryDraw(state: GameState) {
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  return resolveDrawChoices(state);
}

const draw = printedCard(684).corpUtility;
if (draw?.kind !== "purge_virus_location_or_draw_then_bottom_hq")
  throw Error("Missing draw and return");
const required = draw.drawCount - 1 + 3; // One HQ card returns to R&D before mandatory draw.
it.each([required - 1, required])(
  "admits the draw/return mode only with the full next mandatory horizon (%s R&D cards)",
  (rd) => {
    const before = position("operation", rd);
    const drawMode = offer(
      before,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        a.payload?.virusHandMode === "draw_bottom",
    );
    expect(drawMode.payload).toMatchObject({
      corpZoneTransitionProjectionMandatoryBaseDrawCountAfter: 2,
      corpZoneTransitionProjectionMandatoryGrossDrawCountAfter: 3,
      corpZoneTransitionProjectionGrossDrawCount: draw.drawCount + 1,
    });
    const { action, decision, input } = select(before);
    // Returning a card now yields no net HQ growth. Test the funding boundary
    // separately from the free decision about spending the last action.
    const candidate = candidates(input).find(
      (c) => c.actionId === drawMode.actionId,
    )!;
    expect(corpCandidatePreservesVoluntaryDrawHorizon(input, candidate)).toBe(
      rd === required,
    );
    if (rd < required) expect(action.actionId).not.toBe(drawMode.actionId);
    const after = nextMandatoryDraw(
      resolveDrawChoices(apply(before, action, decision.selectedChoices)),
    );
    expect(after.winner).toBeNull();
    assertReplay(before, after);
  },
);

it.each([1, 2, 3])(
  "only takes a funded, necessary recycling line (%s R&D cards)",
  (rd) => {
    const before = position("recycle", rd);
    expect(
      getPlayerView(before, "corp").corpMandatoryBaseDrawQuote?.baseCount,
    ).toBe(2);
    expect(getPlayerView(before, "corp").corpMandatoryGrossDrawCount).toBe(3);
    expect(
      getPlayerView(before, "runner").corpMandatoryGrossDrawCount,
    ).toBeUndefined();
    const recycle = offer(
      before,
      "corp",
      (a) =>
        a.type === "activated_card_ability" &&
        before.cardInstances[a.source]?.definitionId === 675,
    );
    const { action, decision } = select(before);
    if (rd === 2) {
      expect(action.actionId).toBe(recycle.actionId);
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.hand_and_agenda_management" },
        priority: { effectiveClass: "P2" },
      });
    } else {
      expect(action.actionId).not.toBe(recycle.actionId);
    }
    const afterAction = resolveDrawChoices(
      apply(before, action, decision.selectedChoices),
    );
    if (rd === 2) expect(afterAction.corp.rd).toHaveLength(3);
    const after = nextMandatoryDraw(afterAction);
    expect(after.winner).toBe(rd === 1 ? "runner" : null);
    assertReplay(before, after);
  },
);

it("keeps normal and source-bound clicks as distinct routes of one recycling plan", () => {
  const before = position("recycle", 1);
  const source = before.corp.servers
    .flatMap((server) => server.root)
    .find((id) => before.cardInstances[id]?.definitionId === 675)!;
  grantSourceBoundActions(before, {
    side: "corp",
    sourceCardInstanceId: source,
    sourceDefinitionId: 675,
    amount: 1,
  });
  const offers = getLegalActions(before, "corp").filter(
    (offer) =>
      offer.source === source && offer.type === "activated_card_ability",
  );
  expect(offers).toHaveLength(2);
  let state = before;
  for (let count = 0; count < 2; count++) {
    const { action, decision } = select(state);
    expect(action).toMatchObject({ source, type: "activated_card_ability" });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    state = resolveDrawChoices(apply(state, action, decision.selectedChoices));
  }
  const after = nextMandatoryDraw(state);
  expect(after.winner).toBeNull();
  assertReplay(before, after);
});
