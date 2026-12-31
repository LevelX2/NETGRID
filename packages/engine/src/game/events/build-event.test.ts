import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, getLegalActions } from "../../index";
import type { PublicContextForActionDependencies } from "../../public-context";
import { createGame } from "../create-game";
import { hashState } from "../hash";
import { replayGameEvents } from "../replay";
import { toPublicEvent, toPublicEventForSide } from "../view/public-event-view";
import {
  buildEvent,
  buildEventWithHost,
  configureBuildEventHost,
  eventVisibilityForAction,
  isHiddenInfoBarrierEvent,
  type BuildEventHost,
} from "./build-event";
import { clickCostForAction, creditCostForAction } from "../engine-runtime-internal/runtime-port-bindings";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";

describe("game event builder", () => {
  it("publishes actual draw and hand sizes without exposing drawn cards", () => {
    const state = createGame({
      seed: "public-draw-count",
      setupMode: "completed",
    });
    const drawnId = state.corp.rd[0]!;
    const expectedHq = [...state.corp.hq, drawnId];
    const expectedRd = state.corp.rd.slice(1);
    const legalAction = mandatoryDrawLegalAction(state);
    const result = applyAction(state, playerActionFor(state, legalAction));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected a completed draw");
    expect(result.state.corp.hq).toEqual(expectedHq);
    expect(result.state.corp.rd).toEqual(expectedRd);
    expect(result.state.cardInstances[drawnId]!.zone).toEqual({
      side: "corp",
      zone: "hq",
    });
    for (const surface of [
      toPublicEvent(result.event),
      toPublicEventForSide(result.event, "runner"),
    ]) {
      expect(surface.publicPayload).toMatchObject({
        corpHqCountBefore: state.corp.hq.length,
        corpHqCountAfter: result.state.corp.hq.length,
        corpRdDrawnToHqCount: 1,
      });
      expect(JSON.stringify(surface)).not.toContain(drawnId);
      expect(surface.publicPayload.creditChanges).toBeUndefined();
      expect(surface).not.toHaveProperty("privatePayload");
    }
  });

  it.each([0, 1])("sets the barrier for %i newly drawn first-damage cards", (count) => {
    const previous = createGame({ seed: "first-damage-barrier", setupMode: "completed" });
    const next = nextState(previous);
    const action = {
      ...mandatoryDrawLegalAction(previous),
      type: "resolve_choice",
      side: "runner",
      payload: { choiceVisibility: "public" },
    } satisfies LegalAction;
    const event = buildEventWithHost(
      testBuildEventHost({ firstDamageDrawnCount: count }),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      action,
      playerActionFor(previous, action),
    );
    expect(isHiddenInfoBarrierEvent(event)).toBe(count === 1);
    expect(toPublicEvent(event)).not.toHaveProperty("privatePayload");
  });

  it("keeps integer cost components and actual install click separately in the public receipt", () => {
    const previous = createGame({
      seed: "public-cost-components",
      setupMode: "completed",
    });
    previous.runner.clicks = 4;
    const after = nextState(previous);
    // Controlled internal read only, not a submitted or playable external action.
    const components = [
      { clicks: 1 },
      { clicks: 2, credits: 2 },
      { credits: 3 },
      {},
      { clicks: 0, credits: 0 },
      { clicks: null, credits: null },
      { clicks: 1.5, credits: 2.5 },
    ] as unknown as LegalAction["costs"];
    const base = {
      ...mandatoryDrawLegalAction(previous),
      side: "runner",
      type: "activated_card_ability",
      costs: components,
    } satisfies LegalAction;
    expect(clickCostForAction(base)).toBe(3);
    expect(creditCostForAction(base)).toBe(5);
    expect(clickCostForAction({ ...base, costs: [] })).toBe(0);
    expect(creditCostForAction({ ...base, costs: [] })).toBe(0);
    const receipt = (action: LegalAction) =>
      buildEventWithHost(
        testBuildEventHost(),
        previous.stateVersion,
        after.stateVersion,
        hashState(after),
        previous,
        after,
        action,
        playerActionFor(previous, action),
      ).publicPayload;
    expect(receipt(base)).toMatchObject({
      actionCostClicks: 3,
      turnActionOrdinalStart: 1,
      turnActionOrdinalEnd: 3,
    });
    const install = { ...base, type: "install_card" } as const;
    expect(
      receipt({ ...install, payload: {} }).actionCostClicks,
    ).toBeUndefined();
    expect(
      receipt({ ...install, payload: { runnerInstallClickSpent: true } }),
    ).toMatchObject({
      actionCostClicks: 1,
      turnActionOrdinalStart: 1,
      turnActionOrdinalEnd: 1,
    });
  });

  it("reports both public credit pools at the actual boundaries of a payment", () => {
    const previous = createGame({
      seed: "public-credit-changes",
      setupMode: "completed",
    });
    previous.corp.credits = 7;
    previous.runner.credits = 5;
    const next = nextState(previous);
    next.corp.credits = 3;
    next.runner.credits = 6;
    const action = {
      ...mandatoryDrawLegalAction(previous),
      type: "activated_card_ability",
      costs: [{ credits: 6 }],
    } satisfies LegalAction;
    const event = buildEventWithHost(
      testBuildEventHost(),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      action,
      playerActionFor(previous, action),
    );
    for (const surface of [
      toPublicEvent(event),
      toPublicEventForSide(event, "runner"),
      toPublicEventForSide(event, "corp"),
    ]) {
      expect(surface.publicPayload.creditChanges).toEqual([
        { side: "corp", before: 7, after: 3 },
        { side: "runner", before: 5, after: 6 },
      ]);
    }
  });

  it.each([
    "start_run",
    "play_event",
    "activated_card_ability",
    "resolve_choice",
  ] as const)(
    "binds an actual run started by %s without duplicate primary semantics",
    (type) => {
      const previous = createGame({
        seed: `run-event-${type}`,
        setupMode: "completed",
      });
      const next = nextState(previous);
      next.run = {
        runId: 441226,
        attackedServerId: "hq",
        accessServerOverride: "rd",
        phase: "access",
        position: { kind: "server", serverId: "hq" },
        brokenSubroutineIndexes: [],
        resolvedSubroutineIndexes: [],
        successful: true,
      };
      const action: LegalAction = {
        ...mandatoryDrawLegalAction(previous),
        type,
        side: "runner",
      };
      const internalEffectId = "private.debug.effect";
      if (type !== "start_run") {
        action.resolvedEffects = [
          {
            effectId: internalEffectId,
            kind: "gain_credits",
            visibility: "public",
            amount: 1,
          },
          {
            effectId: internalEffectId,
            kind: "gain_credits",
            visibility: "public",
            amount: 2,
          },
        ];
      }
      const event = buildEventWithHost(
        testBuildEventHost({ damageResolved: true, damageAmount: 0 }),
        previous.stateVersion,
        next.stateVersion,
        hashState(next),
        previous,
        next,
        action,
        playerActionFor(previous, action),
      );
      expect(event.publicPayload).toMatchObject({
        actionType: type,
        serverId: "hq",
        abilityFamily: "run-access",
        effectKind: "run",
      });
      if (type === "start_run")
        expect(event.publicPayload.resolvedEffects).toBeUndefined();
      else {
        expect(event.publicPayload.resolvedEffects).toEqual([
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            amount: 1,
          },
          {
            effectId: 1,
            kind: "gain_credits",
            visibility: "public",
            amount: 2,
          },
          {
            effectId: 2,
            kind: "start_run",
            visibility: "public",
            side: "runner",
            runId: 441226,
            serverId: "hq",
            accessServerId: "rd",
          },
        ]);
        for (const side of ["runner", "corp"] as const) {
          expect(
            toPublicEventForSide(event, side).publicPayload.resolvedEffects,
          ).toEqual(event.publicPayload.resolvedEffects);
        }
        expect(JSON.stringify(event.publicPayload)).not.toContain(
          internalEffectId,
        );
        expect(
          action.resolvedEffects?.map((effect) => effect.effectId),
        ).toEqual([internalEffectId, internalEffectId]);
      }
      expect(event.privatePayload?.runner).toEqual({
        action: playerActionFor(previous, action),
        legalAction: action,
        actorReferences: { source: "game_rule" },
      });
    },
  );

  it("builds the same basic event shape without exposing private payloads", () => {
    const state = createGame({
      seed: "arch-60-basic-event",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const playerAction = playerActionFor(state, legalAction);
    const next = nextState(state);
    const stateHash = hashState(next);
    const before = JSON.stringify(state);

    const event = buildEventWithHost(
      testBuildEventHost({ testContext: "kept" }),
      state.stateVersion,
      next.stateVersion,
      stateHash,
      state,
      next,
      legalAction,
      playerAction,
    );

    expect(JSON.stringify(state)).toBe(before);
    expect(event).toMatchObject({
      eventId: next.stateVersion + 1,
      type: legalAction.type,
      stateVersionBefore: state.stateVersion,
      stateVersionAfter: next.stateVersion,
      stateHashAfter: stateHash,
      visibilityClass: "private_to_side",
      publicPayload: {
        actor: "corp",
        actionType: "mandatory_draw",
        label: legalAction.label,
        testContext: "kept",
      },
    });
    expect(event.privatePayload?.corp).toEqual({
      action: playerAction,
      legalAction,
      actorReferences: { source: "game_rule" },
    });
    expect(toPublicEvent(event)).not.toHaveProperty("privatePayload");
  });

  it.each(["same_action", "runner_encounter_entry"] as const)(
    "labels the bound payment window: %s",
    (origin) => {
      const previous = createGame({
        seed: "arch-60-payment-window-event",
        setupMode: "completed",
      });
      const next = nextState(previous);
      const runnerActs = origin === "same_action";
      const legalAction = {
        ...mandatoryDrawLegalAction(previous),
        side: runnerActs ? "runner" : "corp",
        type: runnerActs ? "break_subroutine" : "decline_rez",
        actionId: runnerActs ? "r5" : "cd",
        label: runnerActs ? "Rent-I-Con: Subroutine brechen" : "Nicht rezzen",
        payload: {
          runnerCostPenaltySupportWindowOpened: true,
          runnerCostPenaltySupportWindowId: 1,
        },
      } satisfies LegalAction;

      next.runnerCostPenaltySupportWindow = {
        windowId: 1,
        originalActionId:
          origin === "same_action" ? legalAction.actionId : "r5",
        amountDue: 2,
        kind: "cost",
        createdAtStateVersion: previous.stateVersion,
      };

      const event = buildEventWithHost(
        testBuildEventHost(),
        previous.stateVersion,
        next.stateVersion,
        hashState(next),
        previous,
        next,
        legalAction,
        playerActionFor(previous, legalAction),
      );

      expect(event.publicPayload).toMatchObject({
        actor: legalAction.side,
        actionType: legalAction.type,
        label: "Kostenfenster geöffnet.",
        runnerCostPenaltySupportWindowOpened: true,
        runnerCostPenaltySupportWindowId: 1,
      });
      // Only the Runner pays, even when a Corp reaction opens the window.
      const field = "runnerCostPenaltySupportOriginalActionId";
      const original = next.runnerCostPenaltySupportWindow.originalActionId;
      expect(event.privatePayload?.runner?.paymentOriginActionId).toBe(original);
      expect(event.privatePayload?.corp?.paymentOriginActionId).toBeUndefined();
      expect(toPublicEventForSide(event, "runner").publicPayload[field]).toBe(
        original,
      );
      for (const payload of [
        event.publicPayload,
        toPublicEvent(event).publicPayload,
        toPublicEventForSide(event, "corp").publicPayload,
      ])
        expect(payload).not.toHaveProperty(field);
    },
  );

  it("publishes canonical counter mutations on the existing action event", () => {
    const previous = createGame({
      seed: "counter-mutation-event",
      setupMode: "completed",
    });
    const next = nextState(previous);
    const legalAction = {
      ...mandatoryDrawLegalAction(previous),
      type: "trigger_ability",
      visibility: "public",
      payload: {
        serverId: "r1",
        counterType: "spy",
        removedCounterAmount: 1,
        remainingCounters: 0,
      },
      counterMutations: [
        publicCounterMutation({
          operation: "remove",
          counterType: "spy",
          scope: { kind: "server", serverId: "r1" },
          before: 1,
          after: 0,
        }),
      ],
      publicVisibilityTransitions: [
        {
          kind: "counter_threshold_identity_visibility_ended",
          counterType: "spy",
          scope: { kind: "server", serverId: "r1" },
          activeAtOrAbove: 1,
          before: 1,
          after: 0,
          cards: [
            {
              definitionId: 342907630,
              serverId: "r1",
              area: "root",
              positionKey: "root:0",
            },
          ],
        },
      ],
    } satisfies LegalAction;

    const event = buildEventWithHost(
      testBuildEventHost(),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(event.publicPayload.counterMutations).toEqual([
      expect.objectContaining({
        counterType: "spy",
        scope: { kind: "server", serverId: "r1" },
        before: 1,
        amount: 1,
        after: 0,
      }),
    ]);
    expect(event.publicPayload.publicVisibilityTransitions).toEqual([
      expect.objectContaining({
        kind: "counter_threshold_identity_visibility_ended",
        scope: { kind: "server", serverId: "r1" },
        before: 1,
        after: 0,
        cards: [
          expect.objectContaining({
            definitionId: 342907630,
            positionKey: "root:0",
          }),
        ],
      }),
    ]);
  });

  it("publishes normalized ability metadata without execution discriminators", () => {
    const previous = createGame({
      seed: "arch-60-normalized-ability-event",
      setupMode: "completed",
    });
    const next = nextState(previous);
    const legalAction = {
      ...mandatoryDrawLegalAction(previous),
      type: "resolve_choice",
      payload: {
        v1922RunnerEventAbility:
          "successful_hq_run_pay_rez_cost_trash_rezzed_ice",
        sourceDefinitionId: 292,
      },
    } satisfies LegalAction;

    const event = buildEventWithHost(
      testBuildEventHost({
        v1922RunnerEventAbility:
          "successful_hq_run_pay_rez_cost_trash_rezzed_ice",
      }),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(event.publicPayload.abilityId).toBe(
      "successful_hq_run_pay_rez_cost_trash_rezzed_ice",
    );
    expect(event.publicPayload).not.toHaveProperty("v1922RunnerEventAbility");
    expect(event.privatePayload?.corp?.legalAction).toEqual(legalAction);
  });

  it("preserves bad-publicity compatibility fields and redacted source cleanup", () => {
    const previous = createGame({
      seed: "arch-60-bad-publicity-event",
      setupMode: "completed",
    });
    previous.corp.badPublicity = 6;
    const next = nextState(previous);
    next.gameEndReason = "bad_publicity_7";
    next.winner = "runner";
    next.corp.badPublicity = 7;
    const legalAction = {
      ...mandatoryDrawLegalAction(previous),
      type: "activated_card_ability",
      payload: {
        sourceVisibility: "redacted",
      },
    } satisfies LegalAction;

    const event = buildEventWithHost(
      testBuildEventHost({
        sourceVisibility: "redacted",
        sourceCardDefinitionId: 129984511,
        sourceDefinitionId: 129984511,
        sourceTitle: "Hidden Source",
      }),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(event.publicPayload.badPublicityThreshold).toBe(7);
    expect(event.publicPayload.corpBadPublicityBefore).toBe(6);
    expect(event.publicPayload.corpBadPublicityAfter).toBe(7);
    expect(event.publicPayload.sourceVisibility).toBe("redacted");
    expect(event.publicPayload.redactedKind).toBe("hidden_resource_source");
    expect(event.publicPayload).not.toHaveProperty("sourceCardDefinitionId");
    expect(event.publicPayload).not.toHaveProperty("sourceDefinitionId");
    expect(event.publicPayload).not.toHaveProperty("sourceTitle");
  });

  it("publishes root assets as rez_card in public and private replay actions", () => {
    const previous = createGame({
      seed: "arch-60-generic-card-rez-event",
      setupMode: "completed",
    });
    const assetId = previous.corp.hq[0]!;
    previous.cardInstances[assetId] = {
      ...previous.cardInstances[assetId]!,
      definitionId: 521,
    };
    const next = structuredClone(previous);
    next.cardInstances[assetId] = {
      ...next.cardInstances[assetId]!,
      rezzed: true,
      faceup: true,
    };
    next.stateVersion += 1;
    const legalAction = {
      ...mandatoryDrawLegalAction(previous),
      actionId: `corp.rez.${assetId}`,
      type: "rez_card",
      label: "Karte rezzen",
      source: assetId,
      payload: { cardId: assetId, rootRez: true },
      visibility: "public",
    } satisfies LegalAction;

    const event = buildEventWithHost(
      testBuildEventHost(),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(event.type).toBe("rez_card");
    expect(event.publicPayload).toMatchObject({
      actionType: "rez_card",
      cardDefinitionId: 521,
    });
    expect(event.visibilityClass).toBe("hidden_info_barrier");
    expect(event.privatePayload?.corp?.legalAction).toMatchObject({
      type: "rez_card",
      payload: { cardId: assetId, rootRez: true },
    });
  });

  it("keeps hidden-info visibility classification with PublicEvent projection", () => {
    const state = createGame({
      seed: "arch-60-hidden-info-event",
      setupMode: "completed",
    });
    const legalAction = {
      ...mandatoryDrawLegalAction(state),
      type: "play_operation",
      label: "Operation spielen",
    } satisfies LegalAction;
    const next = nextState(state);

    const event = buildEventWithHost(
      testBuildEventHost(),
      state.stateVersion,
      next.stateVersion,
      hashState(next),
      state,
      next,
      legalAction,
      playerActionFor(state, legalAction),
    );

    expect(eventVisibilityForAction(legalAction)).toBe("hidden_info_barrier");
    expect(isHiddenInfoBarrierEvent(event)).toBe(true);
    expect(toPublicEvent(event).publicPayload).not.toHaveProperty(
      "privatePayload",
    );
  });

  it("builds replayable events with stable StateHash through the public apply path", () => {
    const state = createGame({
      seed: "arch-60-replay-event",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const result = applyAction(state, playerActionFor(state, legalAction));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const replay = replayGameEvents(state, [result.event]);

    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(result.stateHash);
    expect(hashState(replay.state)).toBe(result.stateHash);
    expect(replay.state.corp.hq).toEqual(result.state.corp.hq);
    expect(replay.state.corp.rd).toEqual(result.state.corp.rd);

    // Same seed, version and sizes, but a different initial next draw.
    const foreign = structuredClone(state);
    [foreign.corp.rd[0], foreign.corp.rd[1]] = [
      foreign.corp.rd[1]!,
      foreign.corp.rd[0]!,
    ];
    expect(hashState(foreign)).not.toBe(hashState(state));
    const mismatchedReplay = replayGameEvents(foreign, [result.event]);
    expect(mismatchedReplay.ok).toBe(false);
    expect(mismatchedReplay.errors).toEqual(
      expect.arrayContaining([expect.stringContaining("StateHash mismatch")]),
    );
    expect(mismatchedReplay.actualFinalStateHash).not.toBe(result.stateHash);
  });

  it("binds public event references separately for the two owners", () => {
    const state = createGame({ seed: "public-bindings", setupMode: "completed" });
    const next = nextState(state);
    const action = mandatoryDrawLegalAction(state);
    const event = buildEventWithHost(
      testBuildEventHost({ sourceCardInstanceId: state.corp.identity, targetCardInstanceId: state.runner.identity }),
      state.stateVersion, next.stateVersion, hashState(next), state, next, action, playerActionFor(state, action),
    );
    expect(toPublicEventForSide(event, "runner").publicPayload).toMatchObject({
      sourceCardInstanceId: "corp-identity", targetCardInstanceId: state.runner.identity,
    });
    expect(toPublicEventForSide(event, "corp").publicPayload).toMatchObject({
      sourceCardInstanceId: state.corp.identity, targetCardInstanceId: "runner-identity",
    });
    expect(toPublicEvent(event).publicPayload).toMatchObject({
      sourceCardInstanceId: "corp-identity", targetCardInstanceId: "runner-identity",
    });
  });

  it("projects an exact activated source only into the actor-side event view", () => {
    const previous = createGame({
      seed: "activated-source-side-private-event",
      setupMode: "completed",
    });
    const next = nextState(previous);
    const sourceCardInstanceId = previous.runner.identity;
    const legalAction = {
      actionId: "runner.activated-source-side-private",
      side: "runner",
      type: "activated_card_ability",
      label: "Fähigkeit nutzen",
      source: sourceCardInstanceId,
      timingPoint: previous.timingPoint,
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: previous.stateVersion,
      payload: {
        cardId: sourceCardInstanceId,
        sourceDefinitionId: 587,
      },
    } satisfies LegalAction;
    const event = buildEventWithHost(
      testBuildEventHost({ sourceDefinitionId: 587 }),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(toPublicEventForSide(event, "runner").publicPayload).toMatchObject({
      sourceCardInstanceId,
      sourceDefinitionId: 587,
    });
    expect(toPublicEvent(event).publicPayload).not.toHaveProperty(
      "sourceCardInstanceId",
    );
    expect(
      toPublicEventForSide(event, "corp").publicPayload,
    ).not.toHaveProperty("sourceCardInstanceId");
  });

  it("fails closed when an activated source binding is internally inconsistent", () => {
    const previous = createGame({
      seed: "activated-source-invalid-binding",
      setupMode: "completed",
    });
    const next = nextState(previous);
    const legalAction = {
      actionId: "runner.activated-source-invalid",
      side: "runner",
      type: "activated_card_ability",
      label: "Fähigkeit nutzen",
      source: previous.runner.identity,
      timingPoint: previous.timingPoint,
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: previous.stateVersion,
      payload: {
        cardId: "different-source-instance",
        sourceDefinitionId: 587,
      },
    } satisfies LegalAction;
    const event = buildEventWithHost(
      testBuildEventHost({ sourceDefinitionId: 587 }),
      previous.stateVersion,
      next.stateVersion,
      hashState(next),
      previous,
      next,
      legalAction,
      playerActionFor(previous, legalAction),
    );

    expect(
      toPublicEventForSide(event, "runner").publicPayload,
    ).not.toHaveProperty("sourceCardInstanceId");
  });

  it("uses a configured EventHost and can restore the previous test host", () => {
    const state = createGame({
      seed: "arch-63-configured-event-host",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const next = nextState(state);
    const host = testBuildEventHost({ configuredContext: true });
    const previousHost = configureBuildEventHost(host);
    try {
      const event = buildEvent(
        state.stateVersion,
        next.stateVersion,
        hashState(next),
        state,
        next,
        legalAction,
        playerActionFor(state, legalAction),
      );

      expect(event.publicPayload.configuredContext).toBe(true);
      expect(event.turnSerial).toBe(next.turnSerial ?? 0);
    } finally {
      configureBuildEventHost(previousHost);
    }
  });

  it("throws clearly without a configured EventHost", () => {
    const state = createGame({
      seed: "arch-63-unconfigured-event-host",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const next = nextState(state);
    const previousHost = configureBuildEventHost(undefined);
    try {
      expect(() =>
        buildEvent(
          state.stateVersion,
          next.stateVersion,
          hashState(next),
          state,
          next,
          legalAction,
          playerActionFor(state, legalAction),
        ),
      ).toThrow("BuildEvent-Host ist nicht initialisiert.");
    } finally {
      configureBuildEventHost(previousHost);
    }
  });
});

function mandatoryDrawLegalAction(state: GameState): LegalAction {
  const legalAction = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  );
  if (!legalAction) throw new Error("Missing mandatory draw action.");
  return legalAction;
}

function playerActionFor(
  state: GameState,
  legalAction: LegalAction,
): PlayerAction {
  return {
    matchId: state.matchId,
    side: legalAction.side,
    actionId: legalAction.actionId,
    clientKnownStateVersion: state.stateVersion,
  };
}

function nextState(state: GameState): GameState {
  return {
    ...structuredClone(state),
    stateVersion: state.stateVersion + 1,
  };
}

function testBuildEventHost(
  context: Record<string, unknown> = {},
): BuildEventHost {
  return {
    publicContext: {
      publicContextForAction: () => context,
      deps: {} as PublicContextForActionDependencies,
    },
    constants: {
      badPublicityLossThreshold: 7,
    },
  };
}
