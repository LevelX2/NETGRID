import { expect, it } from "vitest";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  type GameState,
  type CorpPunishRouteQuoteRequest,
} from "@netgrid/shared";
import {
  quoteCorpPunishRoute,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
} from "../../index";
import {
  fixture,
  apply,
  offer,
} from "../../../../../tests/maintenance-window/emergency-mandate/fixture";
import {
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";

function request(
  state: GameState,
  source: string,
  kind: "tag" | "trace_tag" = "tag",
): CorpPunishRouteQuoteRequest {
  const c = state.cardInstances[source]!,
    ability = engineCardByDefinitionId(c.definitionId)!.engine.abilities!.find(
      (a) => a.kind === "on_play",
    )!,
    action = offer(
      state,
      (a) => a.type === "play_operation" && a.source === source,
    );
  return {
    schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    matchId: state.matchId,
    side: "corp",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    campaignId: "first-receipt",
    routeId: "native-tag",
    steps: [
      {
        stepId: "tag",
        order: 0,
        kind,
        sourceCardInstanceId: source,
        sourceCapabilityBindingKind: "card_spec_capability_key",
        sourceCapabilityId: canonicalCapabilityId(
          c.definitionId,
          ability.capabilityKey,
        ),
        currentLegalActionId: action.actionId,
      },
    ],
  };
}
it.each([
  { copies: 1, shield: false, minimum: 2 },
  { copies: 2, shield: false, minimum: 4 },
  { copies: 2, shield: true, minimum: 2 },
])(
  "shares receipt packets and single-turn prevention ($copies copies, shield=$shield)",
  ({ copies, shield, minimum }) => {
    const state = fixture(copies, shield, false);
    state.corp.credits = 20;
    state.runner.tags = 1;
    const source = moveCorpCardToHq(state, 499),
      before = structuredClone(state),
      hash = hashState(state);
    expect(quoteCorpPunishRoute(state, request(state, source))).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        damageEnvelope: {
          rawDamage: { net: copies * 2, total: copies * 2 },
          effectiveDamage: { minimum, maximum: copies * 2 },
        },
      },
    });
    expect(hashState(state)).toBe(hash);
    expect(state).toEqual(before);
  },
);
it.each([
  { credits: 0, minimumTags: 1, minimumDamage: 2 },
  { credits: 100, minimumTags: 0, minimumDamage: 0 },
])(
  "projects trace success and resistance before receipt damage ($credits Runner credits)",
  ({ credits, minimumTags, minimumDamage }) => {
    const state = fixture(1, false, false);
    state.corp.credits = 20;
    state.runner.tags = 1;
    state.runner.credits = credits;
    state.traceRulesProfile = "modern_open";
    state.runnerTurnFlags!.runAttemptsLastTurn = 1;
    const source = addCorpCardToHqForTest(state, 496, "first-receipt-trace"),
      before = structuredClone(state);
    expect(
      quoteCorpPunishRoute(state, request(state, source, "trace_tag")),
    ).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        tagOutcomeEnvelope: { addedTags: { minimum: minimumTags, maximum: 1 } },
        damageEnvelope: {
          rawDamage: { net: 2, total: 2 },
          effectiveDamage: { minimum: minimumDamage, maximum: 2 },
        },
      },
    });
    expect(state).toEqual(before);
  },
);
it("does not consume or renew a receipt while quoting it", () => {
  let state = fixture(0, false, false);
  state.corp.credits = 20;
  state.runner.tags = 1;
  let source = moveCorpCardToHq(state, 499);
  state = apply(
    state,
    offer(state, (a) => a.source === source && a.type === "play_operation"),
  );
  scoreCorpAgendaForTest(state, 724);
  source = moveCorpCardToHq(state, 499);
  expect(quoteCorpPunishRoute(state, request(state, source))).toMatchObject({
    ok: true,
    quote: {
      complete: true,
      damageEnvelope: { rawDamage: { net: 0, total: 0 } },
    },
  });
  expect(
    getPlayerView(state, "runner").runnerTagReceiptDamageQuote!.packets,
  ).toEqual([]);
});
it("does not turn a private damage discard or seed into a public forecast", () => {
  const state = fixture(2, true, false);
  state.runner.tags = 1;
  const source = moveCorpCardToHq(state, 499),
    r = request(state, source),
    other = structuredClone(state),
    grip = other.runner.grip[0]!,
    stack = other.runner.stack[0]!;
  removeEverywhere(other, grip);
  removeEverywhere(other, stack);
  other.runner.grip.push(stack);
  other.cardInstances[stack]!.zone = { side: "runner", zone: "grip" };
  other.runner.stack.push(grip);
  other.cardInstances[grip]!.zone = { side: "runner", zone: "stack" };
  other.seed = "different-private-discard-seed";
  expect(quoteCorpPunishRoute(other, r)).toEqual(
    quoteCorpPunishRoute(state, r),
  );
  const text = JSON.stringify(quoteCorpPunishRoute(state, r));
  for (const id of state.runner.grip)
    expect(text).not.toContain('"' + id + '"');
  const corpView = getPlayerView(state, "corp");
  const alternateCorpView = getPlayerView(other, "corp");
  expect(alternateCorpView).toEqual(corpView);
  for (const id of [grip, stack]) {
    expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(id));
    expect(JSON.stringify(alternateCorpView)).not.toContain(JSON.stringify(id));
  }
  expect(JSON.stringify(alternateCorpView)).not.toContain(other.seed);
  expect(
    getPlayerView(state, "runner").own.gripOrHq.map((card) => card.instanceId),
  ).toContain(grip);
  expect(
    getPlayerView(other, "runner").own.gripOrHq.map((card) => card.instanceId),
  ).toContain(stack);
  expect(state.randomCounter).toBe(other.randomCounter);
});
it("keeps current-rig damage facts actor-private and strips them from numbered offers", () => {
  const state = fixture(2, true);
  const view = getPlayerView(state, "runner"),
    q = view.runnerTagReceiptDamageQuote!;
  expect(q).toMatchObject({
    stateVersion: state.stateVersion,
    packets: [{ amount: 2 }, { amount: 2 }],
  });
  expect(q.budgets).toContainEqual(
    expect.objectContaining({
      complete: true,
      minimumDamage: 2,
      maximumDamage: 4,
    }),
  );
  expect(
    getPlayerView(state, "corp").runnerTagReceiptDamageQuote,
  ).toBeUndefined();
  expect(
    buildMatchPlayerOffer(view).runnerTagReceiptDamageQuote,
  ).toBeUndefined();
});
