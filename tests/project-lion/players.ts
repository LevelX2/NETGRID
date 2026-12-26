import { expect } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import type {
  ApiSidePayload,
  EngineResult,
  GameState,
  MatchActionSubmission,
  OfferedPlayerView,
  PlayerAction,
  Side,
  VisibleCard,
} from "../../packages/shared/src/index";
import { bindHumanAction } from "../../apps/web/features/match-session/human-action";
import { createMatchSessionState } from "../../apps/web/features/match-session/match-session-state";
import { nativeInput } from "../maintenance-window/final-support/fixture";
import { scriptedPlayer, type Move } from "./scripted-player";

export function human(
  matchId: string,
  playerView: OfferedPlayerView,
  move: Move,
  bundle?: string,
): MatchActionSubmission {
  const { side } = playerView;
  const store = createMatchSessionState();
  const binding = store.setSession({
    side,
    matchId,
    displayName: "Test",
    sessionToken: "seat",
    reconnectToken: "return",
    webSocketUrl: "ws://example.invalid",
  });
  const payload: ApiSidePayload = {
    matchId,
    side,
    playerView,
    matchVersion: 100 + playerView.stateVersion,
    matchStatus: "active",
    isPublic: false,
    opponentStatus: {
      side: side === "corp" ? "runner" : "corp",
      connected: true,
    },
  };
  if (!store.acceptView(payload, binding)) throw Error("missing_live_offer");
  const offers = playerView.legalActions.filter(
    (a) =>
      a.type === move.type &&
      (move.source === undefined || a.source === move.source) &&
      (move.server === undefined || a.payload?.serverId === move.server) &&
      a.payload?.normalAdvanceSelectedSourceIds === bundle,
  );
  expect(offers).toHaveLength(1);
  const choice = playerView.pendingChoice;
  const option =
    move.optionIndex !== undefined
      ? choice?.options[move.optionIndex]
      : choice?.options.find((o) => o.value === move.option);
  const rendered = store.getSnapshot();
  const input = bindHumanAction(
    rendered,
    store.getSnapshot(),
    offers[0]!,
    move.optionIndices && choice
      ? {
          choiceId: choice.choiceId,
          selectedOptionIds: move.optionIndices.map(
            (i) => choice.options[i]!.id,
          ),
        }
      : (move.option !== undefined || move.optionIndex !== undefined) &&
          choice &&
          option
        ? { choiceId: choice.choiceId, selectedOptionIds: [option.id] }
        : undefined,
  );
  if (!input) throw Error("missing_human_action");
  return { ...input, idempotencyKey: `human-${playerView.stateVersion}` };
}

function knowledge(
  view: OfferedPlayerView,
  raw: ReturnType<typeof getPlayerView>,
) {
  const own = view.own;
  function cardFacts(c: VisibleCard) {
    return [
      c.instanceId,
      c.definitionId,
      c.known,
      c.type,
      c.rezzed,
      c.maintenance,
      c.advancementCounters,
      c.advancementRequirement,
      c.agendaPoints,
      c.counters,
    ];
  }
  const {
    presentationKey: _display,
    options,
    ...question
  } = view.pendingChoice ?? {};
  function parameters(action: OfferedPlayerView["legalActions"][number]) {
    // Transport hints and duplicated fields. The matching choice, timing,
    // resource costs and source-by-source quote are compared independently.
    if (action.payload?.drawCardsRequestedAmount !== undefined)
      expect(action.payload.drawCardsRequestedAmount).toBe(
        action.payload.drawCardsAmount,
      );
    if (action.payload?.counterRemoveCreditCost !== undefined)
      expect(action.costs).toContainEqual(
        expect.objectContaining({
          credits: action.payload.counterRemoveCreditCost,
        }),
      );
    const {
      drawCardsRequestedAmount: _requested,
      counterRemoveCreditCost: _removal,
      corpActionRiskProjectionJson: _forecast,
      choiceId: _id,
      choiceKind: _kind,
      choiceVisibility: _visibility,
      runnerActionPaidWindowRez: _rez,
      traceWindowSelfRez: _trace,
      cardImplementationAbility: _activation,
      cardImplementationAbilityLabel: _label,
      basicAdvanceCreditCost: _cost,
      basicAdvanceDiscount: _discount,
      basicAdvanceDiscountSourceCardIds: _sources,
      basicAdvanceDiscountSourceDefinitionIds: _definitions,
      basicAdvanceOrdinal: _ordinal,
      ...fields
    } = action.payload ?? {};
    return fields;
  }
  return {
    side: view.side,
    actor: view.activeSide,
    phase: view.phase,
    timing: view.timingPoint,
    version: view.stateVersion,
    winner: view.winner,
    credits: own.credits,
    clicks: own.clicks,
    tags: own.tags,
    points: own.agendaPoints,
    rig: own.rig?.map(cardFacts),
    run: view.run,
    trace: view.trace,
    hand: own.gripOrHq.map((c) => [c.instanceId, c.definitionId]),
    deckSize: own.stackOrRdCount,
    opponent: {
      ...view.opponent,
      // Turn-start preference menus are a browser setting, not a current
      // offer. Validate the annotation separately, retaining every other fact.
      rig: view.opponent.rig?.map(({ turnStartOrderSide, ...card }) => {
        if (turnStartOrderSide !== undefined) {
          expect(card.known).toBe(true);
          expect(turnStartOrderSide).toBe(card.controller);
        }
        return card;
      }),
    },
    servers: view.servers.map((server) => ({
      id: server.id,
      advance: server.corpAdvancePlanQuote,
      ice: server.ice.map(cardFacts),
      root: server.root.map(cardFacts),
    })),
    history: view.publicEvents.map((e) => [
      e.eventId,
      e.type,
      e.stateVersionAfter,
      e.publicPayload.actor,
      e.publicPayload.actionType,
      e.publicPayload.serverId,
      e.publicPayload.cardDefinitionId,
    ]),
    actions: view.legalActions
      .filter((a) => a.payload?.normalAdvanceSelectedSourceIds === undefined)
      .map((a) => ({
        type: a.type,
        source: a.source,
        costs: a.costs,
        side: a.side,
        valid: a.expiresAtStateVersion,
        timing: a.timingPoint,
        payload: parameters(a),
        targets: a.targetRequirements,
        choices: a.choiceRequirements,
      })),
    choice: view.pendingChoice && {
      ...question,
      options: options?.map(({ card, metadata, ...option }, index) => {
        const {
          sourceTitle: _title,
          cardTitle: _cardTitle,
          ...fields
        } = metadata ?? {};
        if (fields.optionKind === "do_not_prevent") {
          expect(option.presentation).toBe("pass");
          delete fields.optionKind;
        }
        // The AI uses a typed quote for the two Ripcord options. Numbered
        // offers omit quotes, so check the corresponding input before mapping.
        if (
          view.pendingChoice?.source === "v120.event_modification.avoid" &&
          options?.some((o) => o.card?.definitionId === 1226)
        ) {
          const native = raw.pendingChoice!.options[index]!;
          const q = native.runnerPreventionQuote!;
          expect(q.optionId).toBe(native.id);
          expect(q.eventType).toBe("add_tag");
          expect(q.packetAmount).toBe(1);
          expect(q.preventedAmount).toBe(
            option.presentation === "pass" ? 0 : 1,
          );
          const kind = q.preventedAmount ? "prevent_tag" : "receive_tag";
          if (fields.optionKind !== undefined)
            expect(fields.optionKind).toBe(kind);
          fields.optionKind = kind;
        }
        // Placement value encodes target and amount. The AI reads the fort
        // and root position from the same visible board, not the web label.
        const {
          placements: _display,
          targetServerId: _fort,
          ...placement
        } = fields;
        const facts = _display !== undefined ? placement : fields;
        return {
          ...option,
          facts,
          card: card && [card.instanceId, card.definitionId, card.known],
        };
      }),
    },
  };
}

export function checked(initial: GameState, result: EngineResult) {
  if (!result.ok) throw Error(result.error.code + " " + result.error.message);
  expect(validateGameState(result.state)).toMatchObject({ ok: true });
  const replay = replayEvents(
    initial,
    result.state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

export function offersFor(state: GameState, side: Side) {
  const view = getPlayerView(state, side);
  const web = buildMatchPlayerOffer(view);
  const ai = nativeInput(state, side);
  // The AI omits presentation details. Every retained event fact must also
  // belong to the controller's public chronicle.
  expect(web.publicEvents).toMatchObject(ai.playerView.publicEvents);
  // A personal hold can add a separate confirmation at Runner turn end.
  // Compare the AI with the Engine offer for an automatic seat. Keep the
  // original held offer for the human and the scripted player below.
  let reference = knowledge(web, view);
  if (
    side === "runner" &&
    state.reinforcedWindowHold?.runner &&
    view.timingPoint === "runner_action.main"
  ) {
    const { reinforcedWindowHold: _hold, ...automatic } = state;
    const automaticView = getPlayerView(automatic, side);
    const automaticOffer = knowledge(
      buildMatchPlayerOffer(automaticView),
      automaticView,
    );
    // The extra stop may change only the rule action's transition payload.
    // Keep card actions, action count, costs and all other facts in the comparison.
    expect(reference).toEqual({
      ...automaticOffer,
      actions: automaticOffer.actions.map((action) =>
        action.type === "end_turn" &&
        action.source === "game_rule" &&
        !state.runnerTurnFlags?.runnerEndTurnCommitted
          ? {
              ...action,
              payload: {
                ...action.payload,
                runnerEndTurnActionsForgone: state.runner.clicks,
              },
            }
          : action,
      ),
    });
    reference = automaticOffer;
  }
  expect(
    knowledge(buildMatchPlayerOffer(ai.playerView), ai.playerView),
  ).toEqual(reference);
  expect(ai.legalActions).toEqual(ai.playerView.legalActions);
  return { view, web, ai };
}

/** The harness alone runs the Engine. The three players receive separate views. */
export function compareMove(state: GameState, side: Side, move: Move) {
  const before = hashState(state);
  const { view, web, ai } = offersFor(state, side);
  const selection = human(state.matchId, web, move);
  const scripted = scriptedPlayer(state.matchId, view, move);
  // Prescribe the same decision at the AI boundary, independent of strategy.
  const candidates = ai.legalActions.filter(
    (a) =>
      a.type === move.type &&
      (move.source === undefined || a.source === move.source) &&
      (move.server === undefined || a.payload?.serverId === move.server) &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  );
  expect(candidates).toHaveLength(1);
  const offered = candidates[0];
  if (!offered || !ai.matchId) throw Error("missing_ai_action");
  const choice = ai.playerView.pendingChoice;
  const answer =
    move.optionIndex !== undefined
      ? choice?.options[move.optionIndex]
      : choice?.options.find((o) => o.value === move.option);
  const decision: PlayerAction = {
    side: ai.side,
    actionId: offered.actionId,
    matchId: ai.matchId,
    clientKnownStateVersion: ai.playerView.stateVersion,
    ...((move.option !== undefined || move.optionIndex !== undefined) &&
    choice &&
    answer
      ? {
          selectedChoices: {
            choiceId: choice.choiceId,
            selectedOptionIds: [answer.id],
          },
        }
      : {}),
  };
  if (move.optionIndices && choice) {
    decision.selectedChoices = {
      choiceId: choice.choiceId,
      selectedOptionIds: move.optionIndices.map((i) => choice.options[i]!.id),
    };
  }
  expect(decision).toEqual(scripted);
  const actual = checked(state, applyMatchActionOffer(state, selection));
  for (const command of [scripted, decision]) {
    const next = checked(state, applyAction(state, command));
    expect(hashState(next)).toBe(hashState(actual));
    for (const seat of ["corp", "runner"] as const) {
      expect(getPlayerView(next, seat)).toEqual(getPlayerView(actual, seat));
    }
  }
  expect(hashState(state)).toBe(before);
  return actual;
}
