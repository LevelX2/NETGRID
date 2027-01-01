import type {
  ChoiceSource,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import { createGame } from "../create-game";
import { applyAction, createGameAfterSetup, getLegalActions } from "../../index";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  resolvePendingChoice,
  type PendingChoiceResolutionHost,
} from "./pending-choice-resolution";

import { RUNNER_END_PROGRAM_ROLL_SOURCE } from "../turn/runner-end-program-roll";
import { RUNNER_TEMPORARY_CONNECTION_CHOICE } from "./runner-stack-connection-choice";
import { RUNNER_UNINSTALL_FOR_STACK_INSTALL } from "./runner-uninstall-for-stack-install";

/** Only a foreign or outdated state can carry a source outside the registry. */
const UNREGISTERED_SOURCE = "unhandled.source" as string as ChoiceSource;

describe("pending choice resolution", () => {
  it.each([
    [
      RUNNER_TEMPORARY_CONNECTION_CHOICE,
      "resolveRunnerTemporaryConnectionChoice",
    ],
    [
      RUNNER_UNINSTALL_FOR_STACK_INSTALL,
      "resolveRunnerUninstallForStackInstall",
    ],
    [RUNNER_END_PROGRAM_ROLL_SOURCE, "resolveRunnerEndProgramRoll"],
  ] as const)(
    "dispatches %s through its explicit Runner host",
    (source, handler) => {
      const state = source === RUNNER_UNINSTALL_FOR_STACK_INSTALL
        ? uninstallChoiceState()
        : stateWithChoice("runner_domain_choice", source);
      const choice = state.pendingChoice!;
      expect(choice.source).toBe(source);
      const selectedOptionIds = choice.options.slice(0, choice.minSelections).map(o => o.id);
      const resolve = vi.fn();
      const resume = vi.fn();
      const offered = getLegalActions(state, "runner").find(candidate => candidate.type === "resolve_choice");
      if (!offered) throw new Error("Missing Runner choice offer");
      expect(selectedOptionIds).toHaveLength(choice.minSelections);
      const player = {
        ...playerChoice(choice.choiceId, selectedOptionIds),
        matchId: state.matchId,
        actionId: offered.actionId,
        clientKnownStateVersion: state.stateVersion,
      };
      const before = structuredClone(state);
      const rejected = applyAction(state, {
        ...player,
        selectedChoices: { choiceId: "other_choice", selectedOptionIds },
      });
      expect(rejected).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
      expect(rejected.state).toEqual(before);
      expect(state).toEqual(before);
      expect(resolve).not.toHaveBeenCalled();
      expect(resume).not.toHaveBeenCalled();

      resolvePendingChoice(
        pendingChoiceHost(state, {
          runner: { [handler]: resolve },
          turn: { resumeRunnerEndTurnAfterDamage: resume },
        }),
        offered,
        player,
      );
      expect(resolve).toHaveBeenCalledExactlyOnceWith(state, offered, player);
      if (source === RUNNER_END_PROGRAM_ROLL_SOURCE) {
        expect(resume).toHaveBeenCalledExactlyOnceWith(state, offered);
      } else {
        expect(resume).not.toHaveBeenCalled();
      }
    },
  );

  it("throws the existing error when the choice is not open", () => {
    const state = stateWithChoice("choice_1", "setup.mulligan");

    expect(() =>
      resolvePendingChoice(
        pendingChoiceHost(state),
        choiceAction("other_choice"),
        playerChoice("other_choice"),
      ),
    ).toThrow("Diese Choice ist nicht offen.");
  });

  it("dispatches setup mulligan choices through the existing callback", () => {
    const state = stateWithChoice("setup_choice", "setup.mulligan");
    const resolveSetupMulliganChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, { setup: { resolveSetupMulliganChoice } }),
      choiceAction("setup_choice"),
      playerChoice("setup_choice", ["keep"]),
    );

    expect(resolveSetupMulliganChoice).toHaveBeenCalledOnce();
    expect(resolveSetupMulliganChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it("dispatches fort-capacity cleanup choices through the lifecycle owner", () => {
    const state = stateWithChoice(
      "fort_cleanup_choice",
      "card_implementation.fort_capacity_cleanup",
    );
    const resolveFortCapacityCleanupChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        lifecycle: { resolveFortCapacityCleanupChoice },
      }),
      choiceAction("fort_cleanup_choice"),
      playerChoice("fort_cleanup_choice", ["target_1"]),
    );

    expect(resolveFortCapacityCleanupChoice).toHaveBeenCalledOnce();
    expect(resolveFortCapacityCleanupChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it("dispatches Shell Traders start-of-turn choices through the runner callback", () => {
    const state = stateWithChoice(
      "shell_choice",
      "runner_start.delayed_install:shell_1:1",
    );
    const resolveDelayedInstallStartTurnChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        runner: { resolveDelayedInstallStartTurnChoice },
      }),
      choiceAction("shell_choice"),
      playerChoice("shell_choice", ["target"]),
    );

    expect(resolveDelayedInstallStartTurnChoice).toHaveBeenCalledOnce();
    expect(resolveDelayedInstallStartTurnChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it.each([
    "v1912.delayed_install_memory",
    "runner.delayed_install_destination",
  ] as const)("dispatches %s through the placement callback", (source) => {
    const state = stateWithChoice(
      "shell_memory_choice",
      `${source}:shell_1:target_1:paid:1`,
    );
    const resolveDelayedInstallPlacementChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        runner: { resolveDelayedInstallPlacementChoice },
      }),
      choiceAction("shell_memory_choice"),
      playerChoice("shell_memory_choice", ["program_1"]),
    );

    expect(resolveDelayedInstallPlacementChoice).toHaveBeenCalledOnce();
    expect(resolveDelayedInstallPlacementChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it("lets hidden-zone search handlers clear the pending choice", () => {
    const state = stateWithChoice("search_choice", "v098.search_stack:1");

    resolvePendingChoice(
      pendingChoiceHost(state, {
        hiddenZone: {
          handleHiddenZoneSearchChoice: () => ({
            handled: true,
            deletePendingChoice: true,
          }),
        },
      }),
      choiceAction("search_choice"),
      playerChoice("search_choice", ["target"]),
    );

    expect(state.pendingChoice).toBeUndefined();
  });

  it("keeps a follow-up choice that a scored agenda sequence just opened", () => {
    const state = stateWithChoice(
      "sequence_choice",
      "card_implementation.scored_agenda_free_rez:agenda_1:1",
    );
    const followUp = stateWithChoice("follow_up", "setup.mulligan")
      .pendingChoice!;
    const sequenceResult = { handled: true, deletePendingChoice: true };

    resolvePendingChoice(
      pendingChoiceHost(state, {
        corp: {
          handleCorpInstallRezSequenceChoice: () => {
            state.pendingChoice = followUp;
            return sequenceResult;
          },
        },
      }),
      choiceAction("sequence_choice"),
      playerChoice("sequence_choice"),
    );

    expect(state.pendingChoice).toBe(followUp);
  });

  it.each([
    ["hidden_search", "p3_38.search_stack_install:source_1"],
    ["nonsearch", "p3_35.access_activation:source_1"],
    ["access", "access.agenda_install_as_runner_program:agenda_1:2"],
  ] as const)("returns a memory choice to its %s owner", (kind, origin) => {
    const owners = {
      hidden_search: vi.fn(() => ({ handled: true })),
      nonsearch: vi.fn(),
      access: vi.fn(),
    };
    const state = stateWithChoice(
      "memory_choice",
      `runner.program_install_memory:${kind}:program_1:0:origin_1:${encodeURIComponent(origin)}`,
    );

    resolvePendingChoice(
      pendingChoiceHost(state, {
        hiddenZone: {
          handleHiddenZoneSearchChoice: owners.hidden_search,
          resolveNonSearchProgramInstallMemoryChoice: owners.nonsearch,
        },
        access: { resolveAccessProgramInstallMemoryChoice: owners.access },
      }),
      choiceAction("memory_choice"),
      playerChoice("memory_choice"),
    );

    for (const [owner, resolve] of Object.entries(owners))
      expect(resolve).toHaveBeenCalledTimes(owner === kind ? 1 : 0);
  });

  it("keeps an open choice intact when no resolver owns it", () => {
    const state = stateWithChoice(
      "unhandled_choice",
      UNREGISTERED_SOURCE,
    );
    const before = state.pendingChoice;

    expect(() =>
      resolvePendingChoice(
        pendingChoiceHost(state),
        choiceAction("unhandled_choice"),
        playerChoice("unhandled_choice", ["decline"]),
      ),
    ).toThrow(expect.objectContaining({ choiceSource: UNREGISTERED_SOURCE }));

    expect(state.pendingChoice).toBe(before);
  });

  it("does not hand a kind that only shares a prefix to the known owner", () => {
    const source = "runner_start.delayed_install_later:shell_1:1";
    const resolveDelayedInstallStartTurnChoice = vi.fn();

    expect(() =>
      resolvePendingChoice(
        pendingChoiceHost(
          stateWithChoice("prefix_choice", source as string as ChoiceSource),
          { runner: { resolveDelayedInstallStartTurnChoice } },
        ),
        choiceAction("prefix_choice"),
        playerChoice("prefix_choice"),
      ),
    ).toThrow(expect.objectContaining({ choiceSource: source }));
    expect(resolveDelayedInstallStartTurnChoice).not.toHaveBeenCalled();
  });

  it.each([
    "v098.search_stack:1",
    "corp.damage_control.prevent_ice_trash:stale",
    "corp.archives_root_install_rez",
  ] as const)("fails closed when the owner of %s declines it", (source) => {
    const state = stateWithChoice("declined_choice", source);
    const before = state.pendingChoice;

    expect(() =>
      resolvePendingChoice(
        pendingChoiceHost(state),
        choiceAction("declined_choice"),
        playerChoice("declined_choice"),
      ),
    ).toThrow(expect.objectContaining({ choiceSource: source }));
    expect(state.pendingChoice).toBe(before);
  });

  it("rejects an unresolved choice through the public action entry point", () => {
    const state = stateWithChoice(
      "unhandled_choice",
      UNREGISTERED_SOURCE,
    );
    const before = structuredClone(state);
    const offered = getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    );
    expect(offered).toBeDefined();

    const result = applyAction(state, {
      ...playerChoice("unhandled_choice", ["target"]),
      matchId: state.matchId,
      actionId: offered!.actionId,
      side: "runner",
      clientKnownStateVersion: state.stateVersion,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "ERR_INVALID_CHOICE",
        message: "Diese Auswahl kann nicht aufgelöst werden.",
      },
    });
    expect(state).toEqual(before);
  });

  it("dispatches Schematics multi-expose review choices through the expose resolver", () => {
    const state = stateWithChoice(
      "schematics_review",
      "p3_36.expose_installed_cards_review:ice_1|asset_1:schematics:36:2",
    );
    const resolveExposeInstalledCorpCardsChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        hiddenZone: { resolveExposeInstalledCorpCardsChoice },
      }),
      choiceAction("schematics_review"),
      playerChoice("schematics_review", ["done"]),
    );

    expect(resolveExposeInstalledCorpCardsChoice).toHaveBeenCalledOnce();
    expect(resolveExposeInstalledCorpCardsChoice.mock.calls[0]?.[0]).toBe(
      state,
    );
  });

  it("dispatches City Surveillance draw decisions through the sequence resolver", () => {
    const state = stateWithChoice(
      "city_choice",
      "runner_draw.draw_tax:1:city_1:0",
    );
    const resolveRunnerDrawSequenceChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        hiddenZone: { resolveRunnerDrawSequenceChoice },
      }),
      choiceAction("city_choice"),
      playerChoice("city_choice", ["take_tag"]),
    );

    expect(resolveRunnerDrawSequenceChoice).toHaveBeenCalledOnce();
    expect(resolveRunnerDrawSequenceChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it("dispatches City Surveillance pre-draw rez decisions through the sequence resolver", () => {
    const state = stateWithChoice(
      "city_rez_choice",
      "runner_draw.draw_tax_rez:1",
    );
    const resolveRunnerDrawSequenceChoice = vi.fn();

    resolvePendingChoice(
      pendingChoiceHost(state, {
        hiddenZone: { resolveRunnerDrawSequenceChoice },
      }),
      choiceAction("city_rez_choice"),
      playerChoice("city_rez_choice", ["pass"]),
    );

    expect(resolveRunnerDrawSequenceChoice).toHaveBeenCalledOnce();
    expect(resolveRunnerDrawSequenceChoice.mock.calls[0]?.[0]).toBe(state);
  });

  it("resumes Schlaghund's source trash after a suspended damage choice", () => {
    const state = stateWithChoice(
      "damage_choice",
      "v120.event_modification.prevent",
    );
    const sourceId = "schlaghund_1" as CardInstanceId;
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [sourceId],
    });
    state.cardInstances[sourceId] = {
      instanceId: sourceId,
      definitionId: 551,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.stateVersion = 1;
    state.pendingChoice!.stateVersion = 1;
    state.executionStack = [{
      kind: "trash_damage_source",
      origin: { source: sourceId, expiresAtStateVersion: 0 },
      sourceCardId: sourceId,
      sourceDefinitionId: 551,
      damageId: "damage.0.551",
    }];
    state.imminentEvent = {
      eventId: "damage_choice",
      eventType: "damage",
      source: { kind: "card", instanceId: sourceId, definitionId: 551 },
      controller: "corp",
      visibility: "hidden_info_barrier",
      createdAtStateVersion: state.stateVersion,
      payload: { damageId: "damage.0.551", damageType: "meat", amount: 10 },
    };
    const trashSource = vi.fn();
    const resolveDamageChoice = vi.fn((current: GameState) => {
      delete current.imminentEvent;
      delete current.pendingChoice;
      delete current.eventModificationWindow;
    });

    const legalAction = choiceAction("damage_choice");
    resolvePendingChoice(
      pendingChoiceHost(state, {
        lifecycle: { trashCorpInstalledCardToArchives: trashSource },
        replacement: {
          resolveEventModificationChoice: resolveDamageChoice,
        },
      }),
      legalAction,
      playerChoice("damage_choice"),
    );

    expect(trashSource).toHaveBeenCalledWith(state, sourceId, legalAction, undefined, "corp_rule");
    expect(state.executionStack).toBeUndefined();
    expect(legalAction.resolvedEffects).toMatchObject([{
      sourceDefinitionId: 551,
      kind: "trash_source",
      side: "corp",
    }]);
  });
});

function uninstallChoiceState(): GameState {
  const state = toRunnerTurn(createGameAfterSetup({
    seed: "uninstall-choice-dispatch",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[1068, 226, 266, 268].map((id) => ({ id, quantity: 1 })),
      ],
    },
  }));
  const source = moveRunnerCardToGrip(state, 1068);
  installRunnerProgramForTest(state, 226);
  installRunnerProgramForTest(state, 266);
  return apply(state, "runner", (a) => a.type === "play_event" && a.source === source);
}

function stateWithChoice(choiceId: string, source: ChoiceSource): GameState {
  const state = createGame({
    seed: `arch-55-${choiceId}`,
    setupMode: "completed",
  });
  state.pendingChoice = {
    choiceId,
    side: "runner",
    source,
    kind: "select_option",
    prompt: "Test choice",
    options: [{ id: "target", label: "Target" }],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility: "public",
  };
  return state;
}

function choiceAction(choiceId: string): LegalAction {
  return {
    actionId: `rn.${choiceId}`,
    side: "runner",
    type: "resolve_choice",
    label: "Choice",
    source: "game_rule",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 0,
    payload: { choiceId },
  };
}

function playerChoice(
  choiceId: string,
  selectedOptionIds: string[] = ["target"],
): PlayerAction {
  return {
    matchId: "local-demo-match",
    side: "runner",
    actionId: `rn.${choiceId}`,
    clientKnownStateVersion: 0,
    selectedChoices: { choiceId, selectedOptionIds },
  };
}

function pendingChoiceHost(
  state: GameState,
  overrides: Partial<{
    lifecycle: Partial<PendingChoiceResolutionHost["lifecycle"]>;
    replacement: Partial<PendingChoiceResolutionHost["replacement"]>;
    setup: Partial<PendingChoiceResolutionHost["setup"]>;
    hiddenZone: Partial<PendingChoiceResolutionHost["hiddenZone"]>;
    access: Partial<PendingChoiceResolutionHost["access"]>;
    corp: Partial<PendingChoiceResolutionHost["corp"]>;
    runner: Partial<PendingChoiceResolutionHost["runner"]>;
    turn: Partial<PendingChoiceResolutionHost["turn"]>;
  }> = {},
): PendingChoiceResolutionHost {
  const unexpected = (name: string) => () => {
    throw new Error(`Unexpected pending choice host call: ${name}`);
  };
  const unhandled = () => ({ handled: false });

  return {
    state,
    lifecycle: {
      trashCorpInstalledCardToArchives: unexpected(
        "trashCorpInstalledCardToArchives",
      ),
      resolveFortCapacityCleanupChoice: unexpected(
        "resolveFortCapacityCleanupChoice",
      ),
      ...overrides.lifecycle,
    },
    setup: {
      resolveSetupMulliganChoice: unexpected("resolveSetupMulliganChoice"),
      resolveDiscardChoice: unexpected("resolveDiscardChoice"),
      ...overrides.setup,
    },
    replacement: {
      resolveReplacementChoice: unexpected("resolveReplacementChoice"),
      resolveEventModificationChoice: unexpected(
        "resolveEventModificationChoice",
      ),
      resumeAddTagContinuation: unexpected("resumeAddTagContinuation"),
      resumeCorpDrawContinuation: unexpected("resumeCorpDrawContinuation"),
      resumeCardCreditGainContinuation: unexpected(
        "resumeCardCreditGainContinuation",
      ),
      resolvePdcaDamageReplacementChoice: unexpected(
        "resolvePdcaDamageReplacementChoice",
      ),
      ...overrides.replacement,
    },
    trace: {
      resolveTraceChoice: unexpected("resolveTraceChoice"),
    },
    hiddenZone: {
      handleHiddenZoneArrangeChoice: unhandled,
      handleHiddenZoneNonSearchChoice: unhandled,
      handleCorpZoneChoice: unhandled,
      handleHiddenZoneSearchChoice: unhandled,
      resolveMultiExposeInstalledCorpCardsChoice: unexpected(
        "resolveMultiExposeInstalledCorpCardsChoice",
      ),
      resolveExposeInstalledCorpCardsChoice: unexpected(
        "resolveExposeInstalledCorpCardsChoice",
      ),
      resolveCorpInstalledEconomyCreditChoice: unexpected(
        "resolveCorpInstalledEconomyCreditChoice",
      ),
      resolveStrategicPlanningGroupDrawChoice: unexpected(
        "resolveStrategicPlanningGroupDrawChoice",
      ),
      resolveCrashEverettDrawChoice: unexpected(
        "resolveCrashEverettDrawChoice",
      ),
      resolveRunnerDrawSequenceChoice: unexpected(
        "resolveRunnerDrawSequenceChoice",
      ),
      resolveRunnerInstalledMultiTrashChoice: unexpected(
        "resolveRunnerInstalledMultiTrashChoice",
      ),
      resolveVirusCounterPreventionChoice: unexpected(
        "resolveVirusCounterPreventionChoice",
      ),
      resolveAdvancementPlacementChoice: unexpected(
        "resolveAdvancementPlacementChoice",
      ),
      resolveDerezRezzedBlackIceChoice: unexpected(
        "resolveDerezRezzedBlackIceChoice",
      ),
      resolvePayRezCostToTrashRezzedIceChoice: unexpected(
        "resolvePayRezCostToTrashRezzedIceChoice",
      ),
      resolveCorpChoiceRezOrTrashIceTargetChoice: unexpected(
        "resolveCorpChoiceRezOrTrashIceTargetChoice",
      ),
      resolveCorpChoiceRezOrTrashIceDecisionChoice: unexpected(
        "resolveCorpChoiceRezOrTrashIceDecisionChoice",
      ),
      resolveTrashUnrezzedIceChoice: unexpected(
        "resolveTrashUnrezzedIceChoice",
      ),
      resolveRandomDiceSplitChoice: unexpected("resolveRandomDiceSplitChoice"),
      resolveRunnerInstalledConnectionTrashBadPublicityChoice: unexpected(
        "resolveRunnerInstalledConnectionTrashBadPublicityChoice",
      ),
      resolveGripInstallTemporaryCreditChoice: unexpected(
        "resolveGripInstallTemporaryCreditChoice",
      ),
      resolveNonSearchProgramInstallMemoryChoice: unexpected(
        "resolveNonSearchProgramInstallMemoryChoice",
      ),
      resolveStackInstallRunCleanupChoice: unexpected(
        "resolveStackInstallRunCleanupChoice",
      ),
      resolvePaidSourceReturnToGripChoice: unexpected(
        "resolvePaidSourceReturnToGripChoice",
      ),
      resolveIncubatorTransformChoice: unexpected(
        "resolveIncubatorTransformChoice",
      ),
      resolveVirusCounterPurgePreserveChoice: unexpected(
        "resolveVirusCounterPurgePreserveChoice",
      ),
      resolveRunnerProgramReturnChoice: unexpected(
        "resolveRunnerProgramReturnChoice",
      ),
      resolveRunnerPrivateLookChoice: unexpected(
        "resolveRunnerPrivateLookChoice",
      ),
      resolveExposePreventionChoice: unexpected(
        "resolveExposePreventionChoice",
      ),
      resolveSenatorialFieldTripChoice: unexpected(
        "resolveSenatorialFieldTripChoice",
      ),
      resolveFortHqReplacementChoice: unexpected(
        "resolveFortHqReplacementChoice",
      ),
      ...overrides.hiddenZone,
    },
    corp: {
      resolveIceRezPaymentChoice: unexpected("resolveIceRezPaymentChoice"),
      handleCorpInstallRezSequenceChoice: unhandled,
      handleScoredAgendaFlowChoice: unhandled,
      ...overrides.corp,
    },
    runner: {
      resolveRunnerTemporaryConnectionChoice: unexpected(
        "resolveRunnerTemporaryConnectionChoice",
      ),
      resolveRunnerUninstallForStackInstall: unexpected(
        "resolveRunnerUninstallForStackInstall",
      ),
      resolveRunnerEndProgramRoll: unexpected("resolveRunnerEndProgramRoll"),
      resolveRunnerProgramTrashBeforeInstallChoice: unexpected(
        "resolveRunnerProgramTrashBeforeInstallChoice",
      ),
      resolveRunnerMemoryCheckpointChoice: unexpected(
        "resolveRunnerMemoryCheckpointChoice",
      ),
      resolveDelayedInstallStartTurnChoice: unexpected(
        "resolveDelayedInstallStartTurnChoice",
      ),
      resolveDelayedInstallPlacementChoice: unexpected(
        "resolveDelayedInstallPlacementChoice",
      ),
      ...overrides.runner,
    },
    run: {
      resolveHqIceSwapChoice: unexpected("resolveHqIceSwapChoice"),
      resolveSecretSpendCompareChoiceInRunModule: unexpected(
        "resolveSecretSpendCompareChoiceInRunModule",
      ),
      resolveHammerStealthLossChoice: unexpected(
        "resolveHammerStealthLossChoice",
      ),
      resolveActiveIceProgramTrashChoiceInRunModule: unexpected(
        "resolveActiveIceProgramTrashChoiceInRunModule",
      ),
      resolvePassRezzedIceProgramTrashChoiceInRunModule: unexpected(
        "resolvePassRezzedIceProgramTrashChoiceInRunModule",
      ),
      resolveRezInterruptJackOutChoice: unexpected(
        "resolveRezInterruptJackOutChoice",
      ),
      resolveBrokenIceVirusCounterChoice: unexpected(
        "resolveBrokenIceVirusCounterChoice",
      ),
      resolveAardvarkInterceptionChoice: unexpected(
        "resolveAardvarkInterceptionChoice",
      ),
      resolveSuccessfulRunInterventionChoiceInRunModule: unexpected(
        "resolveSuccessfulRunInterventionChoiceInRunModule",
      ),
      resolvePostMeatDamageHiddenResourceChoice: unexpected(
        "resolvePostMeatDamageHiddenResourceChoice",
      ),
      resolveStartOfRunFortUtilityChoice: unexpected(
        "resolveStartOfRunFortUtilityChoice",
      ),
      resolveClassicDeflectorChoice: unexpected(
        "resolveClassicDeflectorChoice",
      ),
      resolveTrashProgramChoice: unexpected("resolveTrashProgramChoice"),
      resumeTraceProgramTrashContinuation: unexpected(
        "resumeTraceProgramTrashContinuation",
      ),
      resolveTraceHardwareWreckerTargetChoice: unexpected(
        "resolveTraceHardwareWreckerTargetChoice",
      ),
      resumeTraceHardwareWreckerAfterTrash: unexpected(
        "resumeTraceHardwareWreckerAfterTrash",
      ),
      resumeRunnerTraceCounterRunStartEffects: unexpected(
        "resumeRunnerTraceCounterRunStartEffects",
      ),
      resumeRunStart: unexpected("resumeRunStart"),
      resumeRunEndTrashUsedBreakers: unexpected(
        "resumeRunEndTrashUsedBreakers",
      ),
      resolveRunnerRunStartOrderChoice: unexpected(
        "resolveRunnerRunStartOrderChoice",
      ),
      applyRunnerTraceCounterRunStartEffects: unexpected(
        "applyRunnerTraceCounterRunStartEffects",
      ),
    },
    access: {
      resumeAccessEffectAfterDamage: unexpected(
        "resumeAccessEffectAfterDamage",
      ),
      resolveAccessProgramInstallMemoryChoice: unexpected(
        "resolveAccessProgramInstallMemoryChoice",
      ),
      resolveMercenaryCurrentAccessTrashChoice: unexpected(
        "resolveMercenaryCurrentAccessTrashChoice",
      ),
      resolveSuccessfulRunCreditReplacementChoice: unexpected(
        "resolveSuccessfulRunCreditReplacementChoice",
      ),
      resolveRevealRdUntilAgendaStoreInHqChoice: unexpected(
        "resolveRevealRdUntilAgendaStoreInHqChoice",
      ),
      resolvePreAccessTopRdReorderChoice: unexpected(
        "resolvePreAccessTopRdReorderChoice",
      ),
      ...overrides.access,
    },
    cardImplementation: {
      resumeOnPlayAfterDamage: unexpected("resumeOnPlayAfterDamage"),
      resumePreventableTrashCostContinuation: unexpected(
        "resumePreventableTrashCostContinuation",
      ),
      resolveCardImplementationAccessPaymentChoice: unexpected(
        "resolveCardImplementationAccessPaymentChoice",
      ),
      resolveCardImplementationAdvancementDistributionChoice: unexpected(
        "resolveCardImplementationAdvancementDistributionChoice",
      ),
      resolveCardImplementationMoveAdvancementChoice: unexpected(
        "resolveCardImplementationMoveAdvancementChoice",
      ),
    },
    turn: {
      ...overrides.turn,
      resolveRunnerConnectionUpkeep:
        overrides.turn?.resolveRunnerConnectionUpkeep ??
        unexpected("resolveRunnerConnectionUpkeep"),
      resolveCorpStartOfTurnOrderChoice: unexpected(
        "resolveCorpStartOfTurnOrderChoice",
      ),
      resolveCorpStartOfTurnRezChoice: unexpected(
        "resolveCorpStartOfTurnRezChoice",
      ),
      resumeCorpStartOfTurnOrdering: unexpected(
        "resumeCorpStartOfTurnOrdering",
      ),
      resolveRunnerStartOfTurnOrderChoice: unexpected(
        "resolveRunnerStartOfTurnOrderChoice",
      ),
      resumeRunnerStartOfTurnOrdering: unexpected(
        "resumeRunnerStartOfTurnOrdering",
      ),
      resolveSatelliteMonitorsStartChoice: unexpected(
        "resolveSatelliteMonitorsStartChoice",
      ),
    },
  };
}
