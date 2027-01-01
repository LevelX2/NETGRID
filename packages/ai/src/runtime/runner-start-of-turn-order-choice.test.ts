import { currentOffer } from "../test-fixtures/current-offer.test-support";
import {
  applyAction,
  createGameAfterSetup,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  ONR_V1_9_9_CORP_DECK,
  ONR_V1_9_9_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { describe, expect, it } from "vitest";

import { selectedRunnerStartOfTurnOrderChoiceOptionId } from "./runner-start-of-turn-order-choice";

describe("Runner start-of-turn order choice", () => {
  it("orders a counted start-of-turn income before a private inspection", () => {
    const blackball = 1261,
      reporter = 1275;
    const runnerDeck = {
      ...ONR_V1_9_9_RUNNER_DECK,
      cards: [
        ...ONR_V1_9_9_RUNNER_DECK.cards,
        { id: blackball, quantity: 1 },
        { id: reporter, quantity: 1 },
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "counted-start-order",
        runnerDeck,
        corpDeck: ONR_V1_9_9_CORP_DECK,
      }),
    );
    state.runner.credits = 20;
    for (const definitionId of [blackball, reporter]) {
      const card = moveRunnerCardToGrip(state, definitionId);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === card,
      );
    }
    state.runner.maxHandSize = 20;
    const opening = toRunnerTurn(
      apply(state, "runner", (a) => a.type === "end_turn"),
    );
    const choice = opening.pendingChoice!;
    expect(choice.source).toBe(`runner_start.order:${opening.stateVersion}`);
    const decision = chooseAiAction(
      buildAiDecisionInput(opening, "runner", {
        difficulty: "normal",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      }),
    );
    const [selectedId] = decision.selectedChoices!
      .selectedOptionIds as string[];
    const selected = choice.options.find((option) => option.id === selectedId);
    expect(opening.cardInstances[String(selected?.value)]?.definitionId).toBe(
      blackball,
    );
  });

  it.each([0, 1])(
    "orders native R&D inspection before a Territory upkeep at %i credits",
    (credits) => {
      const theater = 1271,
        reporter = 1275;
      const runnerDeck = {
        ...ONR_V1_9_9_RUNNER_DECK,
        cards: [
          ...ONR_V1_9_9_RUNNER_DECK.cards,
          { id: theater, quantity: 1 },
          { id: reporter, quantity: 1 },
        ],
      };
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `z12-start-order-${credits}`,
          runnerDeck,
          corpDeck: ONR_V1_9_9_CORP_DECK,
        }),
      );
      state.runner.credits = 15;
      const install = (definitionId: number) => {
        const card = moveRunnerCardToGrip(state, definitionId);
        state = apply(
          state,
          "runner",
          (a) => a.type === "install_card" && a.source === card,
        );
        return card;
      };
      const theaterId = install(theater);
      const reporterId = install(reporter);
      state.runner.credits = credits;
      state.runner.maxHandSize = 20;
      const opening = toRunnerTurn(
        apply(state, "runner", (a) => a.type === "end_turn"),
      );
      const inputFor = (s: typeof state, side: "runner" | "corp") => {
        const deck = side === "runner" ? runnerDeck : ONR_V1_9_9_CORP_DECK;
        return buildAiDecisionInput(s, side, {
          difficulty: "normal",
          ownDeckSnapshot: {
            deckSnapshotId: deck.id,
            side,
            cards: deck.cards.map(({ id, quantity }) => ({
              cardId: id,
              quantity,
            })),
          },
        });
      };
      const input = inputFor(opening, "runner");
      expect(
        input.playerView.pendingChoice?.options.map((o) => o.value).sort(),
      ).toEqual([reporterId, theaterId].sort());
      const choice = input.playerView.pendingChoice!;
      expect(choice.source).toBe(`runner_start.order:${opening.stateVersion}`);
      const unbound = structuredClone(input);
      unbound.playerView.own.rig = unbound.playerView.own.rig!.filter(
        (c) => c.instanceId !== reporterId,
      );
      expect(() => chooseAiAction(unbound)).toThrow("window_origin_missing");
      const applyDecision = (s: typeof state, side: "runner" | "corp") => {
        const d = chooseAiAction(inputFor(s, side));
        if (!d.actionId || !d.selectedChoices)
          throw Error("missing native choice");
        const r = applyAction(s, {
          matchId: s.matchId,
          side,
          actionId: d.actionId,
          clientKnownStateVersion: s.stateVersion,
          selectedChoices: d.selectedChoices,
        });
        if (!r.ok) throw Error(r.error.code);
        return { next: r.state, d };
      };
      const order = applyDecision(opening, "runner");
      expect(order.d.selectedChoices?.selectedOptionIds).toEqual([
        choice.options.find((option) => option.value === reporterId)!.id,
      ]);
      expect(
        order.d.decisionDebug?.planFirstDecision?.executionOrigin,
      ).toMatchObject({
        rootPlanInstanceId: "rules",
        leafPlanInstanceId: "rules.window_resolution",
        windowKind: "mandatory_choice",
        stateVersion: opening.stateVersion,
      });
      expect(order.next.runner.credits).toBe(credits);
      expect(order.next.pendingChoice?.source).toBe(
        "runner_start.private_inspection_rd_view",
      );
      let after = applyDecision(order.next, "runner").next;
      if (
        after.pendingChoice?.source ===
        "runner_start.private_inspection_rd_shuffle"
      )
        after = applyDecision(after, "corp").next;
      expect(after.pendingChoice?.source).toBe("runner_start.territory_upkeep");
      expect(after.pendingChoice?.options.map((o) => o.id).sort()).toEqual(
        credits ? ["pay", "trash"] : ["trash"],
      );
      const resolved = applyDecision(after, "runner");
      expect(resolved.d.selectedChoices?.selectedOptionIds).toEqual([
        credits ? "pay" : "trash",
      ]);
      expect(resolved.next.runner.credits).toBe(0);
      expect(resolved.next.runner.rig.resources.includes(theaterId)).toBe(
        credits === 1,
      );
      expect(
        replayEvents(
          opening,
          resolved.next.eventLog.slice(opening.eventLog.length),
        ),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashGameState(resolved.next),
      });
    },
  );

  it("resolves a due credit gain before an optional installed-card conversion without changing the bound action", () => {
    const smithsPawnshopId = "c2f5";
    const topRunnersConferenceId = "c2g1";
    const options = [
      {
        id: `source_${smithsPawnshopId}`,
        label: "Smith's Pawnshop",
        value: smithsPawnshopId,
      },
      {
        id: `source_${topRunnersConferenceId}`,
        label: "Top Runners' Conference",
        value: topRunnersConferenceId,
      },
    ];
    const input = {
      side: "runner",
      seed: "runner-start-order-test",
      decisionId: "runner-start-order-test:89",
      profileId: "runner-start-order-test",
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        stateVersion: 89,
        timingPoint: "runner_action.main",
        winner: null,
        own: {
          credits: 5,
          gripOrHq: [],
          rig: [
            {
              instanceId: smithsPawnshopId,
              definitionId: 392,
              known: true,
              type: "resource",
            },
            {
              instanceId: topRunnersConferenceId,
              definitionId: 396,
              known: true,
              type: "resource",
            },
          ],
          scoreArea: [],
        },
        servers: [],
        opponent: { credits: 5 },
        pendingChoice: {
          choiceId: "runner_start_order_89",
          side: "runner",
          source: "runner_start.order:89",
          prompt: "Choose the next start-of-turn source",
          kind: "select_cards",
          options,
          minSelections: 1,
          maxSelections: 1,
          stateVersion: 89,
          visibility: "hidden_info_barrier",
        },
        legalActions: [],
      },
      legalActions: [],
    } as unknown as AiDecisionInput;
    const action = {
      actionId: "rn",
      side: "runner",
      type: "resolve_choice",
      label: "Resolve choice",
      source: "game_rule",
      timingPoint: "runner_action.main",
      expiresAtStateVersion: 89,
      costs: [],
      choiceRequirements: [
        {
          choiceId: "runner_start_order_89",
          minSelections: 1,
          maxSelections: 1,
          optionIds: options.map((option) => option.id),
        },
      ],
    } as unknown as LegalAction;
    input.legalActions = [action];
    const actionBefore = structuredClone(action);

    expect(
      selectedRunnerStartOfTurnOrderChoiceOptionId(
        input,
        action,
        input.playerView.pendingChoice!,
        input.playerView.pendingChoice!.options,
      ),
    ).toBe(`source_${topRunnersConferenceId}`);
    expect(action).toEqual(actionBefore);
  });

  it("orders two equivalent delayed-install countdown sources without choosing their later target", () => {
    const firstShellId = "c2e9";
    const secondShellId = "c2ea";
    const options = [secondShellId, firstShellId].map((instanceId) => ({
      id: `source_${instanceId}`,
      label: "The Shell Traders",
      value: instanceId,
    }));
    const input = {
      side: "runner",
      seed: "runner-start-order-shell-test",
      decisionId: "runner-start-order-shell-test:175",
      profileId: "runner-start-order-shell-test",
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        stateVersion: 175,
        timingPoint: "runner_action.main",
        winner: null,
        own: {
          credits: 5,
          gripOrHq: [],
          rig: [firstShellId, secondShellId].map((instanceId) => ({
            instanceId,
            definitionId: 388,
            known: true,
            type: "resource",
          })),
          scoreArea: [],
        },
        servers: [],
        opponent: { credits: 11 },
        pendingChoice: {
          choiceId: "runner_start_order_175",
          side: "runner",
          source: "runner_start.order:175",
          prompt: "Choose the next start-of-turn source",
          kind: "select_cards",
          options,
          minSelections: 1,
          maxSelections: 1,
          stateVersion: 175,
          visibility: "hidden_info_barrier",
        },
        legalActions: [],
      },
      legalActions: [],
    } as unknown as AiDecisionInput;
    const action = {
      actionId: "rn",
      side: "runner",
      type: "resolve_choice",
      label: "Resolve choice",
      source: "game_rule",
      timingPoint: "runner_action.main",
      expiresAtStateVersion: 175,
      costs: [],
      choiceRequirements: [
        {
          choiceId: "runner_start_order_175",
          minSelections: 1,
          maxSelections: 1,
          optionIds: options.map((option) => option.id),
        },
      ],
    } as unknown as LegalAction;
    input.legalActions = [action];
    const actionBefore = structuredClone(action);

    expect(
      selectedRunnerStartOfTurnOrderChoiceOptionId(
        input,
        action,
        input.playerView.pendingChoice!,
        input.playerView.pendingChoice!.options,
      ),
    ).toBe(`source_${firstShellId}`);
    expect(action).toEqual(actionBefore);
  });

  it.each([0, 1])(
    "orders actual Kelp and Mateo effects with %i hosted bit",
    (hosted) => {
      const kelp = 1055;
      const mateo = 1064;
      const runnerDeck = {
        ...ONR_V1_9_9_RUNNER_DECK,
        cards: [
          ...ONR_V1_9_9_RUNNER_DECK.cards.filter(
            (card) => card.id !== kelp && card.id !== mateo,
          ),
          { id: kelp, quantity: 1 },
          { id: mateo, quantity: 1 },
        ],
      };
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: "kelp-mateo-start-order",
          runnerDeck,
          corpDeck: ONR_V1_9_9_CORP_DECK,
        }),
      );
      state.runner.credits = 15;
      function install(id: number) {
        const source = moveRunnerCardToGrip(state, id);
        state = apply(
          state,
          "runner",
          (a) => a.type === "install_card" && a.source === source,
        );
        return source;
      }
      const source = install(kelp);
      const income = install(mateo);
      state.cardInstances[source]!.counters = { bit: hosted };
      const pending = toRunnerTurn(
        apply(state, "runner", (a) => a.type === "end_turn"),
      );
      const input = buildAiDecisionInput(pending, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
      const choice = input.playerView.pendingChoice!;
      expect(choice.source).toBe("runner_start.order:" + pending.stateVersion);
      expect(choice.options.map((x) => x.value)).toEqual(
        expect.arrayContaining([source, income]),
      );
      const decision = chooseAiAction(input);
      expect(decision.actionId).toBe(
        currentOffer(input, "resolve_choice", undefined, choice.choiceId)
          .actionId,
      );
      expect(
        decision.decisionDebug?.planFirstDecision?.executionOrigin,
      ).toMatchObject({
        rootPlanInstanceId: "rules",
        leafPlanInstanceId: "rules.window_resolution",
        windowKind: "mandatory_choice",
        stateVersion: pending.stateVersion,
      });
      if (!hosted)
        expect(decision.selectedChoices?.selectedOptionIds).toEqual([
          choice.options.find((option) => option.value === income)!.id,
        ]);
      if (!decision.actionId || !decision.selectedChoices)
        throw Error("missing order decision");
      const result = applyAction(pending, {
        matchId: pending.matchId,
        side: "runner",
        actionId: decision.actionId,
        clientKnownStateVersion: pending.stateVersion,
        selectedChoices: decision.selectedChoices,
      });
      if (!result.ok) throw Error(result.error.code);
      expect(result.state.cardInstances[source]?.counters?.bit ?? 0).toBe(
        1 - hosted,
      );
      expect(result.state.runner.credits - pending.runner.credits).toBe(
        1 + hosted,
      );
      const replay = replayEvents(
        pending,
        result.state.eventLog.slice(pending.eventLog.length),
      );
      expect(replay).toMatchObject({
        ok: true,
        actualFinalStateHash: hashGameState(result.state),
      });
    },
  );

  it("settles an accessed agenda before due hosted credits in the native start window", () => {
    const runnerDeck = {
      ...ONR_V1_9_9_RUNNER_DECK,
      cards: [...ONR_V1_9_9_RUNNER_DECK.cards, { id: 386, quantity: 1 }],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "runner-start-delayed-agenda",
        runnerDeck,
        corpDeck: {
          ...ONR_V1_9_9_CORP_DECK,
          cards: [
            ...ONR_V1_9_9_CORP_DECK.cards,
            { id: 411, quantity: 2 },
            { id: 432, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    scoreRunnerAgendaForTest(state, 411);
    scoreRunnerAgendaForTest(state, 411);
    expect(getPlayerView(state, "runner").own.agendaPoints).toBe(6);
    const resourceId = moveRunnerCardToGrip(state, 386);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === resourceId,
    );
    const schemeId = putCorpRootInRemote(state, 563);
    const agendaId = putCorpRootInRemote(state, 432);
    state.delayedAccessEffects = [
      {
        kind: "delayed_agenda_access_replacement",
        agendaId,
        serverId: "r1",
        sourceDefinitionId: 563,
        sourceCardInstanceId: schemeId,
        resolveAt: "runner_start_turn",
      },
    ];

    state = toRunnerTurn(
      apply(state, "runner", (action) => action.type === "end_turn"),
    );
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const choice = input.playerView.pendingChoice!;
    const action = input.legalActions[0]!;
    const agendaSlot = "hr1.r1";
    expect(JSON.stringify(choice)).not.toContain(agendaId);
    const agendaOption = choice.options.find(
      (option) => option.value === agendaSlot,
    );
    expect(choice.source).toBe("runner_start.order:" + state.stateVersion);
    expect(input.legalActions).toHaveLength(1);
    const resolve = currentOffer(
      input,
      "resolve_choice",
      undefined,
      choice.choiceId,
    );
    expect(choice.options.map((option) => option.value)).toEqual(
      expect.arrayContaining([agendaSlot, resourceId]),
    );
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      "runnerStartDelayedAgendaPoints",
    );

    const decision = chooseAiAction(input);
    expect(agendaOption?.metadata?.runnerStartDelayedAgendaPoints).toBe(4);
    expect(decision.actionId).toBe(resolve.actionId);
    expect(decision.selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: [agendaOption!.id],
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.executionOrigin,
    ).toMatchObject({
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      windowKind: "mandatory_choice",
      stateVersion: state.stateVersion,
    });

    const unquotedChoice = structuredClone(choice);
    delete unquotedChoice.options.find((option) => option.value === agendaSlot)!
      .metadata;
    expect(
      selectedRunnerStartOfTurnOrderChoiceOptionId(
        input,
        action,
        unquotedChoice,
        unquotedChoice.options,
      ),
    ).toBeUndefined();

    if (!decision.actionId || !decision.selectedChoices)
      throw new Error("Expected a complete start-of-turn choice.");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.runner.scoreArea).toContain(agendaId);
    expect(result.state.winner).toBe("runner");
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
  });
  it("binds the native hardware reserve roll source without guessing its result", () => {
    const agent = 1039;
    const kelp = 1055;
    const runnerDeck = {
      ...ONR_V1_9_9_RUNNER_DECK,
      cards: [
        ...ONR_V1_9_9_RUNNER_DECK.cards.filter(
          (card) => card.id !== agent && card.id !== kelp,
        ),
        { id: agent, quantity: 1 },
        { id: kelp, quantity: 1 },
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "diagnostic-kelp-order",
        runnerDeck,
        corpDeck: ONR_V1_9_9_CORP_DECK,
      }),
    );
    state.runner.credits = 15;
    function install(id: number) {
      const instance = moveRunnerCardToGrip(state, id);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === instance,
      );
      return instance;
    }
    const agentId = install(agent),
      kelpId = install(kelp);
    state.cardInstances[kelpId]!.counters = { bit: 1 };
    const pending = toRunnerTurn(
      apply(state, "runner", (a) => a.type === "end_turn"),
    );
    const view = (s: typeof state) =>
      buildAiDecisionInput(s, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
    const input = view(pending);
    const choice = input.playerView.pendingChoice!;
    expect(choice.source).toBe("runner_start.order:" + pending.stateVersion);
    expect(choice.options.map((o) => o.value).sort()).toEqual(
      [agentId, kelpId].sort(),
    );
    const absent = structuredClone(input);
    absent.playerView.own.rig = absent.playerView.own.rig!.filter(
      (c) => c.instanceId !== agentId,
    );
    expect(() => chooseAiAction(absent)).toThrow("window_origin_missing");
    function decide(s: typeof state) {
      const d = chooseAiAction(view(s));
      if (!d.actionId || !d.selectedChoices)
        throw Error("missing native choice");
      const r = applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: d.actionId,
        clientKnownStateVersion: s.stateVersion,
        selectedChoices: d.selectedChoices,
      });
      if (!r.ok) throw Error(r.error.code);
      return { d, state: r.state };
    }
    const order = decide(pending);
    expect(order.d.selectedChoices?.selectedOptionIds).toEqual([
      choice.options.find((option) => option.value === kelpId)!.id,
    ]);
    expect(
      order.d.decisionDebug?.planFirstDecision?.executionOrigin,
    ).toMatchObject({
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      stateVersion: pending.stateVersion,
    });
    expect(order.state.runner.credits - pending.runner.credits).toBe(1);
    expect(order.state.pendingChoice?.source).toBe(
      "runner_start.hardware_reserve_roll",
    );
    expect(order.state.pendingChoice?.sourceCardInstanceId).toBe(agentId);
    expect(order.state.cardInstances[agentId]!.counters?.bit ?? 0).toBe(0);
    const rolled = decide(order.state);
    expect(rolled.d.selectedChoices?.selectedOptionIds).toEqual(["roll"]);
    expect([1, 2, 3]).toContain(
      rolled.state.cardInstances[agentId]!.counters?.bit,
    );
    expect(rolled.state.runner.credits).toBe(order.state.runner.credits);
    expect(
      replayEvents(
        pending,
        rolled.state.eventLog.slice(pending.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashGameState(rolled.state),
    });
  });
});
