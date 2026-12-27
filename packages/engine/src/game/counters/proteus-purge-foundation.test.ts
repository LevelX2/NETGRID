import { toRunnerTurn } from "../../test-fixtures/mechanic-smoke-fixtures";
import { RandomPurposeCode } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  Side,
} from "@netgrid/shared";

function apply(
  state: GameState,
  side: Side,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
): GameState {
  const action = getLegalActions(state, side).find(predicate);
  expect(action).toBeDefined();
  if (!action) throw new Error("Missing action");
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function proteusPurgeFixture(): GameState {
  const state = createGame({
    seed: "proteus-8a-purge-foundation",
    setupMode: "completed",
  });
  state.activeSide = "corp";
  state.phase = "run";
  state.timingPoint = "run.jack_out_window";
  state.corp.clicks = 0;
  state.runnerVirusPurgeWindow = {
    windowId: "1.special_effect.1",
    timingFamily: "run_special_effect",
  };
  state.purgeableRunnerVirusCounters = {
    corp: { tax: 2 },
    servers: { rd: { socket_rd: 1 } },
    effects: {
      public_doom_roll: {
        counterType: "doom",
        amount: 1,
        publicLabel: "Doom-Counter",
      },
    },
  };
  state.cardInstances[state.corp.identity] = {
    ...state.cardInstances[state.corp.identity]!,
    counters: {
      virus: 4,
      link_reduction_counter: 2,
      breaker_strength_penalty: 1,
    },
  };
  return state;
}

describe("Proteus Phase 8a purgeable Runner-virus foundation", () => {
  it("projects a non-main purge LegalAction and purges only registered Runner-virus counters", () => {
    const state = proteusPurgeFixture();
    const initial = structuredClone(state);
    const legalActions = getLegalActions(state, "corp");
    const purge = legalActions.find(
      (action) => action.type === "purge_runner_virus_counters",
    );

    expect(purge).toMatchObject({
      side: "corp",
      source: "game_rule",
      costs: [],
      payload: {
        purgeModel: "future_action_debt",
        actionDebtAdded: 3,
        actionCapacityMinimumAvailableActions: 0,
        timingWindowId: "1.special_effect.1",
      },
    });
    expect(legalActions.map((action) => action.type)).not.toContain(
      "purge_virus_counters",
    );
    expect(getLegalActions(state, "runner")).toEqual([]);

    if (!purge) throw new Error("Missing Proteus purge action");
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: purge.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
    expect(hashState(state)).toBe(hashState(initial));

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: purge.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");
    expect(hashState(state)).toBe(hashState(initial));

    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: purge.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    const next = result.state;

    expect(next.purgeableRunnerVirusCounters).toBeUndefined();
    const afterHash = hashState(next);
    expect(applyAction(next, {
      matchId: next.matchId, side: "corp", actionId: purge.actionId,
      clientKnownStateVersion: next.stateVersion,
    }).ok).toBe(false);
    expect(hashState(next)).toBe(afterHash);
    expect(next.cardInstances[next.corp.identity]?.counters).toMatchObject({
      virus: 4,
      link_reduction_counter: 2,
      breaker_strength_penalty: 1,
    });
    expect(next.corp.clicks).toBe(0);
    expect(next.corpActionDebt).toMatchObject({
      forgoActionsPending: 3,
      entries: [
        {
          reason: "proteus_virus_purge",
          remaining: 3,
          createdAtStateVersion: state.stateVersion,
          source: "proteus_purge",
        },
      ],
    });
    expect(next.eventLog.at(-1)?.visibilityClass).toBe("public");
    expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "purge_runner_virus_counters",
      purgeModel: "future_action_debt",
      purgedCounterType: "runner_virus",
      purgedRunnerVirusCounters: 4,
      actionDebtAdded: 3,
      corpActionDebtTotalAfter: 3,
      timingWindowId: "1.special_effect.1",
      timingFamily: "run_special_effect",
    });
    expect(
      String(next.eventLog.at(-1)?.publicPayload.purgedCounterSummary),
    ).toContain("corp:tax=2");
    expect(next.randomDrawRecords).toEqual(initial.randomDrawRecords);
    expect(
      replayEvents(initial, next.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  });

  it("projects public-safe counter displays for corp and server scoped counters", () => {
    const state = proteusPurgeFixture();
    const runnerView = getPlayerView(state, "runner");
    const corpTaxDisplay = runnerView.opponent.identity.counterDisplays?.find(
      (display) => display.id === "runner_virus_corp_tax",
    );
    const rdSocketDisplay = runnerView.servers
      .find((server) => server.id === "rd")
      ?.counterDisplays?.find(
        (display) => display.id === "runner_virus_server_rd_socket_rd",
      );

    expect(corpTaxDisplay).toMatchObject({
      amount: 2,
      displayKind: "virus",
      counterType: "tax",
      usageHint: "status_marker",
    });
    expect(rdSocketDisplay).toMatchObject({
      amount: 1,
      displayKind: "virus",
      counterType: "socket_rd",
      usageHint: "status_marker",
    });
  });

  it("uses LegalActions to deterministically pay down Corp action debt after mandatory draw", () => {
    let state = proteusPurgeFixture();
    state = apply(
      state,
      "corp",
      (action) => action.type === "purge_runner_virus_counters",
    );
    state.phase = "corp_draw_phase";
    state.timingPoint = "corp_draw.mandatory_draw";
    state.activeSide = "corp";
    state.corp.clicks = 3;

    expect(getLegalActions(state, "corp").map((action) => action.type)).toEqual(
      ["mandatory_draw"],
    );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    expect(state.corpActionDebt?.forgoActionsPending).toBe(3);

    for (const expectedDebtBefore of [3, 2, 1]) {
      const actionTypes = getLegalActions(state, "corp").map(
        (action) => action.type,
      );
      expect(actionTypes).toEqual(["forgo_action"]);
      const before = state.stateVersion;
      state = apply(state, "corp", (action) => action.type === "forgo_action");
      expect(state.stateVersion).toBe(before + 1);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "forgo_action",
        actionDebtPaid: 1,
        corpActionDebtTotalBefore: expectedDebtBefore,
        corpActionDebtTotalAfter: expectedDebtBefore - 1,
      });
    }

    expect(state.corpActionDebt).toBeUndefined();
    expect(state.corp.clicks).toBe(0);
    expect(getLegalActions(state, "corp").map((action) => action.type)).toEqual(
      ["end_turn"],
    );
  });

  it.each([1, 3])(
    "offers a main-phase purge with %s available actions and creates future debt",
    (clicks) => {
      let state = createGame({
        seed: "proteus-8a-main-phase-runner-virus-purge",
        setupMode: "completed",
      });
      state.activeSide = "corp";
      state.phase = "corp_action_phase";
      state.timingPoint = "corp_action.main";
      state.corp.clicks = clicks;
      state.purgeableRunnerVirusCounters = {
        corp: { vienna: 2 },
      };

      const purge = getLegalActions(state, "corp").find(
        (action) => action.type === "purge_runner_virus_counters",
      );
      expect(purge).toMatchObject({
        label: "Runner-Virus-Counter purgen (3 Aktionen aussetzen)",
        costs: [],
        payload: {
          purgeModel: "future_action_debt",
          actionDebtAdded: 3,
          actionCapacityMinimumAvailableActions: 1,
          timingFamily: "corp_main_action",
        },
      });

      state = apply(
        state,
        "corp",
        (action) => action.type === "purge_runner_virus_counters",
      );

      expect(state.purgeableRunnerVirusCounters).toBeUndefined();
      expect(state.corp.clicks).toBe(clicks);
      expect(state.corpActionDebt).toMatchObject({
        forgoActionsPending: 3,
      });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "purge_runner_virus_counters",
        purgedRunnerVirusCounters: 2,
        actionDebtAdded: 3,
        timingFamily: "corp_main_action",
      });
      expect(
        getLegalActions(state, "corp").map((action) => action.type),
      ).toEqual(["forgo_action"]);
      for (let remaining = clicks; remaining > 0; remaining--) {
        state = apply(
          state,
          "corp",
          (action) => action.type === "forgo_action",
        );
      }
      expect(state.corp.clicks).toBe(0);
      expect(state.corpActionDebt?.forgoActionsPending ?? 0).toBe(3 - clicks);
      expect(
        getLegalActions(state, "corp").some(
          (action) => action.type === "purge_runner_virus_counters",
        ),
      ).toBe(false);
    },
  );

  it("applies Tax and Pipe counters at Corp start of turn", () => {
    let state = toRunnerTurn(
      createGame({
        seed: "proteus-8d-tax-pipe-start",
        setupMode: "completed",
      }),
    );
    state.runner.clicks = 0;
    state.corp.credits = 5;
    state.purgeableRunnerVirusCounters = {
      corp: { tax: 5, pipe: 2 },
    };

    state = apply(state, "runner", (action) => action.type === "end_turn");

    expect(state.activeSide).toBe("corp");
    expect(state.timingPoint).toBe("corp_draw.mandatory_draw");
    expect(state.corp.credits).toBe(3);
    expect(state.corpActionDebt).toMatchObject({
      forgoActionsPending: 2,
      entries: [
        {
          reason: "pipe_counter",
          remaining: 2,
          source: "start_of_turn_effect",
        },
      ],
    });
    expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "lose_credits",
          side: "corp",
          amount: 2,
          sourceDefinitionId: 155,
        }),
        expect.objectContaining({
          kind: "counter_change",
          counterType: "pipe",
          amount: 2,
        }),
      ]),
    );
  });

  it.each([0, 4])(
    "converts a complete Socket set with %i remaining clicks",
    (clicks) => {
      let state = createGame({
        seed: "proteus-viral-pipeline-conversion",
        setupMode: "completed",
      });
      const sourceCardId = "viral_pipeline_1" as CardInstanceId;
      state.activeSide = "runner";
      state.phase = "runner_action_phase";
      state.timingPoint = "runner_action.main";
      state.runner.clicks = clicks;
      state.runner.rig.programs.push(sourceCardId);
      state.cardInstances[sourceCardId] = {
        instanceId: sourceCardId,
        definitionId: 157 as CardDefinitionId,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        advancementCounters: 0,
        strengthModifier: 0,
      };
      state.purgeableRunnerVirusCounters = {
        servers: {
          archives: { socket_archives: 1 },
          hq: { socket_hq: 1 },
          rd: { socket_rd: 1 },
        },
      };

      const conversion = getLegalActions(state, "runner").find(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === sourceCardId &&
          action.payload?.cardImplementationAbilityKey ===
            "convert_socket_set_to_pipe_counter",
      );

      if (!conversion)
        throw new Error(
          `Missing Viral Pipeline conversion: ${JSON.stringify(
            getLegalActions(state, "runner").map((action) => ({
              type: action.type,
              source: action.source,
              label: action.label,
              payload: action.payload,
            })),
          )}`,
        );
      expect(conversion).toMatchObject({
        label: "Convert Socket counters into a Pipe counter",
        costs: [],
        payload: {
          cardImplementationAbilityKey: "convert_socket_set_to_pipe_counter",
        },
      });

      if (clicks === 0) {
        expect(getLegalActions(state, "runner").map((a) => a.type)).toEqual([
          "activated_card_ability",
          "end_turn",
        ]);
        expect(
          applyAction(state, {
            matchId: state.matchId,
            side: "runner",
            actionId: conversion.actionId,
            clientKnownStateVersion: state.stateVersion - 1,
          }).ok,
        ).toBe(false);
        expect(
          applyAction(state, {
            matchId: state.matchId,
            side: "corp",
            actionId: conversion.actionId,
            clientKnownStateVersion: state.stateVersion,
          }).ok,
        ).toBe(false);
      }

      state = apply(
        state,
        "runner",
        (action) => action.actionId === conversion.actionId,
      );

      expect(state.runner.clicks).toBe(clicks);
      expect(state.purgeableRunnerVirusCounters).toEqual({
        corp: { pipe: 1 },
      });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "activated_card_ability",
      });
      expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "counter_change",
            counterType: "pipe",
            amount: 1,
            sourceDefinitionId: 157,
          }),
        ]),
      );
    },
  );

  it("resolves Scaldan start-of-turn dice through RandomDrawRecords and the Bad-Publicity gate", () => {
    let state = toRunnerTurn(
      createGame({
        seed: "proteus-8f-scaldan-start",
        setupMode: "completed",
      }),
    );
    state.runner.clicks = 0;
    state.corp.badPublicity = 6;
    state.purgeableRunnerVirusCounters = {
      corp: { scaldan: 12 },
    };
    const initial = structuredClone(state);

    state = apply(state, "runner", (action) => action.type === "end_turn");

    const resolvedEffects = state.eventLog.at(-1)?.publicPayload
      .resolvedEffects as
      | Array<{ counterType?: unknown; dieRoll?: unknown }>
      | undefined;
    const scaldanEffects =
      resolvedEffects?.filter((effect) => effect.counterType === "scaldan") ??
      [];
    const hitCount = scaldanEffects.filter(
      (effect: { dieRoll?: unknown }) => Number(effect.dieRoll) >= 5,
    ).length;

    expect(scaldanEffects).toHaveLength(12);
    expect(
      state.randomDrawRecords.slice(initial.randomDrawRecords.length),
    ).toHaveLength(12);
    expect(scaldanEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          counterType: "scaldan",
          dieSize: 6,
          sourceDefinitionId: 152,
        }),
      ]),
    );
    expect(hitCount).toBeGreaterThan(1);
    const protectedStart = structuredClone(initial);
    protectedStart.reinforcedWindowHold = { corp: true };
    const held = apply(protectedStart, "runner", (a) => a.type === "end_turn");
    const pass = getLegalActions(held, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(held.pendingChoice?.options.map((o) => o.id)).toEqual(["decline"]);
    const answer = applyAction(held, {
      matchId: held.matchId,
      side: "corp",
      actionId: pass.actionId,
      clientKnownStateVersion: held.stateVersion,
      selectedChoices: {
        choiceId: held.pendingChoice!.choiceId,
        selectedOptionIds: ["decline"],
      },
    });
    if (!answer.ok) throw Error(answer.error.message);
    const end = answer.state;
    expect(end.winner).toBe("runner");
    expect(end.corp.badPublicity).toBe(6 + hitCount);
    expect(end.randomDrawRecords).toEqual(state.randomDrawRecords);
    expect(end.pendingChoice).toBeFalsy();
    expect(end.runnerBadPublicityAttempts).toBeUndefined();
    const receipt = end.eventLog.at(-1)!.publicPayload;
    expect(receipt.runnerBadPublicityResponseOffered).toBeUndefined();
    expect(receipt).toMatchObject({
      runnerBadPublicityAttempted: hitCount,
      runnerBadPublicityApplied: hitCount,
      corpBadPublicityBefore: 6,
      corpBadPublicityAfter: 6 + hitCount,
    });
    expect(
      receipt.resolvedEffects?.filter(
        (e) =>
          e.kind === "add_bad_publicity" &&
          e.sourceDefinitionId === 152 &&
          e.amount === 1,
      ),
    ).toHaveLength(hitCount);
    const replay = replayEvents(
      protectedStart,
      end.eventLog.slice(protectedStart.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    expect(state.corp.badPublicity).toBe(6 + hitCount);
    expect(state.winner).toBe("runner");
    expect(state.gameEndReason).toBe("bad_publicity_7");
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });

  it("resolves Armageddon Doom install rolls through corp install LegalActions", () => {
    let state = createGame({
      seed: "proteus-8f-armageddon-install",
      setupMode: "completed",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    state.corp.credits = 20;
    state.purgeableRunnerVirusCounters = {
      corp: { doom: 30 },
    };
    const initial = structuredClone(state);
    const installAction = getLegalActions(state, "corp").find(
      (action) =>
        action.type === "install_card" &&
        typeof action.payload?.cardId === "string",
    );
    expect(installAction).toBeDefined();
    if (!installAction) throw new Error("Missing corp install action");
    const installedCardId = installAction.payload?.cardId as CardInstanceId;

    state = apply(
      state,
      "corp",
      (action) => action.actionId === installAction.actionId,
    );

    const publicPayload = state.eventLog.at(-1)?.publicPayload;
    const randomRecords = state.randomDrawRecords.slice(
      initial.randomDrawRecords.length,
    );
    const rolls = randomRecords
      .filter(
        (record) =>
          record.purpose[0] === RandomPurposeCode.VirusInstallDie &&
          record.purpose[1] === 136,
      )
      .map((record) => Math.floor(record.value * 6) + 1);
    const hitCount = rolls.filter((roll) => roll === 6).length;

    expect(rolls).toHaveLength(30);
    expect(randomRecords).toHaveLength(30);
    expect(publicPayload).toMatchObject({
      actionType: "install_card",
    });
    expect(publicPayload).not.toHaveProperty("proteusDoomInstallRolls");
    expect(publicPayload).not.toHaveProperty("proteusDoomRandomPurposes");
    expect(hitCount).toBeGreaterThan(0);
    expect(state.purgeableRunnerVirusCounters?.corp?.doom).toBe(30 - hitCount);
    expect(state.cardInstances[installedCardId]?.zone).toMatchObject({
      side: "corp",
      zone: "archives",
    });
    expect(publicPayload).not.toHaveProperty(
      "trashedInstalledCardDefinitionId",
    );
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
});
