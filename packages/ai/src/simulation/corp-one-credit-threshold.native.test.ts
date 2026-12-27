import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpImmediateOperationThresholdPreparations } from "../corp/economy/economy-signals";
import { buildAiDecisionInputDto } from "../input-dto";
import { marginalCredit } from "./corp-linear-comparison";

const accounts = 493;
const operationReserve = 5;

function apply(state: GameState, offer: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: offer.expiresAtStateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.stateHash).toBe(hashState(result.state));
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}

function uniqueOffer(state: GameState, type: LegalAction["type"]) {
  const found = getLegalActions(state, "corp").filter((a) => a.type === type);
  expect(found).toHaveLength(1);
  return found[0]!;
}

function operation(state: GameState, source: string) {
  return getLegalActions(state, "corp").find(
    (a) => a.type === "play_operation" && a.source === source,
  );
}

// Only fixture setup is controlled. A forecast is evidence about the branch,
// not a planner choice; every command below uses a freshly issued LegalAction.
function origin(cash: number, clicks: number, count = 1) {
  const setup = createGameAfterSetup({
    seed: "native-one-credit-exact-operation",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(({ id }) => id !== accounts),
        { id: accounts, quantity: count },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
    traceRulesProfile: "modern_open",
  });
  const state = apply(setup, uniqueOffer(setup, "mandatory_draw"));
  const copies = [...state.corp.hq, ...state.corp.rd].filter(
    (id) => state.cardInstances[id]!.definitionId === accounts,
  );
  expect(copies).toHaveLength(count);
  for (const id of copies) {
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.rd = state.corp.rd.filter((x) => x !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  state.corp.credits = cash;
  state.corp.clicks = clicks;
  expect(validateGameState(state).ok).toBe(true);
  return { state, copies };
}

function checkReplay(from: GameState, to: GameState) {
  const replay = replayEvents(from, to.eventLog.slice(from.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(to));
}

function offersAfterCredit(state: GameState) {
  const credit = uniqueOffer(state, "gain_credit");
  const ctl = createCorpTurnForecast(state);
  expect(ctl.version).toBe(state.stateVersion);
  const projected = ctl.start(credit.actionId);
  if (!projected.known) throw Error(projected.reason);
  const after = apply(state, credit);
  expect(projected.view.own.credits).toBe(after.corp.credits);
  expect(projected.view.own.clicks).toBe(after.corp.clicks);
  expect(projected.view.stateVersion).toBe(after.stateVersion);
  return { credit, projected, after };
}

describe("one native credit against one bound operation", () => {
  it.each([
    {
      name: "exact crossing",
      cash: 4,
      clicks: 2,
      before: false,
      after: true,
      threshold: true,
    },
    {
      name: "already payable",
      cash: 5,
      clicks: 2,
      before: true,
      after: true,
      threshold: false,
    },
    {
      name: "still short",
      cash: 3,
      clicks: 2,
      before: false,
      after: false,
      threshold: false,
    },
    {
      name: "reserve met but no click left",
      cash: 4,
      clicks: 1,
      before: false,
      after: false,
      threshold: false,
    },
  ])("$name", (example) => {
    const {
      state,
      copies: [source],
    } = origin(example.cash, example.clicks);
    const playerView = getPlayerView(state, "corp");
    const input = buildAiDecisionInputDto({
      side: "corp",
      playerView,
      legalActions: getLegalActions(state, "corp"),
      eventTail: playerView.publicEvents,
      matchId: state.matchId,
      difficulty: "normal",
      seed: state.seed,
      decisionId: "native-one-credit-observation",
      actionNumber: state.stateVersion,
      profileId: "native-one-credit",
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    });
    const before = operation(state, source!);
    expect(!!before).toBe(example.before);
    const { credit, projected, after } = offersAfterCredit(state);
    const signals = corpImmediateOperationThresholdPreparations(
      input,
      candidates,
    );
    expect(signals.filter((s) => s.sourceInstanceId === source)).toEqual(
      example.threshold
        ? [
            expect.objectContaining({
              actionIds: [credit.actionId],
              funding: [{ actionId: credit.actionId, creditsAfterFunding: 5 }],
              threshold: {
                currentCredits: 4,
                operationCreditCost: 5,
                fundingGap: 1,
              },
            }),
          ]
        : [],
    );
    expect(after.corp.credits).toBe(example.cash + 1);
    expect(after.corp.clicks).toBe(example.clicks - 1);
    const reserve = marginalCredit(example.cash, operationReserve);
    expect(reserve.exactClosureExtraCost).toBe(
      after.corp.credits >= operationReserve
        ? after.corp.credits - operationReserve
        : null,
    );
    const realized = operation(after, source!);
    const quoted = projected.continuations.filter(
      (o) => o.type === "play_operation" && o.source === source,
    );
    expect(!!realized).toBe(example.after);
    expect(quoted).toHaveLength(Number(example.after));
    if (before) {
      // Control branch: already legal without funding; payable is not marginal.
      const direct = apply(state, before);
      expect(direct.corp.credits).toBe(example.cash + 4);
      checkReplay(state, direct);
    }
    if (realized) {
      const match = quoted[0]!;
      expect(match).toMatchObject({ clicks: 1, credits: 5, server: null });
      expect(match.matches(realized)).toBe(true);
      const selected = match.project();
      if (!selected.known) throw Error(selected.reason);
      const completed = apply(after, realized);
      expect(completed.corp.credits).toBe(after.corp.credits + 4);
      expect(completed.corp.clicks).toBe(after.corp.clicks - 1);
      expect(completed.corp.hq).not.toContain(source);
      expect(completed.corp.archives).toContain(source);
      expect(selected.view.own.credits).toBe(completed.corp.credits);
      expect(selected.view.stateVersion).toBe(completed.stateVersion);
      checkReplay(state, completed);
    } else {
      checkReplay(state, after);
    }
  });

  it("does not mistake another payable copy or a stale command for the bound follow-up", () => {
    const {
      state,
      copies: [source, other],
    } = origin(4, 2, 2);
    const { after, projected } = offersAfterCredit(state);
    const exact = operation(after, source!)!;
    const sibling = operation(after, other!)!;
    const quote = projected.continuations.find(
      (o) => o.type === "play_operation" && o.source === source,
    )!;
    expect(exact.costs).toEqual(sibling.costs);
    expect(quote.matches(exact)).toBe(true);
    expect(quote.matches(sibling)).toBe(false);
    expect(
      quote.matches({ ...exact, expiresAtStateVersion: state.stateVersion }),
    ).toBe(false);
    expect(
      applyAction(after, {
        matchId: after.matchId,
        side: "corp",
        actionId: exact.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    const otherPaid = apply(after, sibling);
    expect(otherPaid.corp.hq).toContain(source);
    expect(otherPaid.corp.archives).toContain(other);
    checkReplay(state, otherPaid);
  });

  it("does not turn a hidden draw into a quoted successor", () => {
    const { state } = origin(4, 2);
    const permuted = structuredClone(state);
    const [first, second] = permuted.corp.rd;
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    permuted.corp.rd.splice(0, 2, second!, first!);
    const output = [state, permuted].map((s) => {
      const draw = uniqueOffer(s, "draw_card");
      const result = createCorpTurnForecast(s).start(draw.actionId);
      expect(result).toEqual({ known: false, reason: "information_boundary" });
      const drawn = apply(s, draw);
      checkReplay(s, drawn);
      return {
        version: getPlayerView(s, "corp").stateVersion,
        result,
        drawn: drawn.corp.hq.at(-1),
      };
    });
    expect(output[0]?.result).toEqual(output[1]?.result);
    expect(output[0]?.version).toBe(output[1]?.version);
    expect(output[0]?.drawn).not.toBe(output[1]?.drawn);
  });
});
