import type { ChoiceRequest, GameState, LegalAction } from "@netgrid/shared";
import {
  configureLegalActionGenerationHost,
  type LegalActionGenerationHost,
} from "./legal-actions";
import { buildLegalAction } from "./turn/action-builders";

type StateHostFn<T> = (state: GameState) => T;

export type LegalActionHostCompositionHost = {
  actions: {
    buildChoiceAction: (state: GameState, choice: ChoiceRequest) => LegalAction;
    corpRunnerActionPaidWindowActions: StateHostFn<LegalAction[]>;
    runnerRunSpecialEffectActions: StateHostFn<LegalAction[]>;
    cardPreparationForQuote: (state: GameState, action: LegalAction) => void;
    executeCorpProjectionAction?: (
      state: GameState,
      action: LegalAction,
      selectedChoices?: string[],
    ) => void;
    installCorpRootForQuote: (state: GameState, action: LegalAction) => void;
    rezCorpRootForQuote: (
      state: GameState,
      sourceId: string,
      action?: LegalAction,
    ) => void;
    rezCorpIceForQuote?: (
      state: GameState,
      sourceId: string,
      action: LegalAction,
    ) => void;
    resolveActivatedAbilityForQuote: (
      state: GameState,
      action: LegalAction,
    ) => boolean;
  };
  counters: {
    corpActionDebtPending: StateHostFn<number>;
    purgeableRunnerVirusCounterTotal: StateHostFn<number>;
  };
  hosts: {
    installCardHost: StateHostFn<
      ReturnType<LegalActionGenerationHost["hosts"]["installCardHost"]>
    >;
    encounterSpecialWindowHost: StateHostFn<
      ReturnType<
        LegalActionGenerationHost["hosts"]["encounterSpecialWindowHost"]
      >
    >;
    corpMainActionGenerationHost: StateHostFn<
      ReturnType<
        LegalActionGenerationHost["hosts"]["corpMainActionGenerationHost"]
      >
    >;
    runnerMainActionGenerationHost: StateHostFn<
      ReturnType<
        LegalActionGenerationHost["hosts"]["runnerMainActionGenerationHost"]
      >
    >;
    runnerEncounterActionHost: StateHostFn<
      ReturnType<
        LegalActionGenerationHost["hosts"]["runnerEncounterActionHost"]
      >
    >;
    encounterEntryHost: StateHostFn<
      ReturnType<LegalActionGenerationHost["hosts"]["encounterEntryHost"]>
    >;
    runRezWindowHost: StateHostFn<
      ReturnType<LegalActionGenerationHost["hosts"]["runRezWindowHost"]>
    >;
    runMovementHost: StateHostFn<
      ReturnType<LegalActionGenerationHost["hosts"]["runMovementHost"]>
    >;
    runCardImplementationActionHost: StateHostFn<
      ReturnType<
        LegalActionGenerationHost["hosts"]["runCardImplementationActionHost"]
      >
    >;
    runnerAccessActionHost: StateHostFn<
      ReturnType<LegalActionGenerationHost["hosts"]["runnerAccessActionHost"]>
    >;
  };
};

export type LegalActionHostComposition = {
  legalActionGenerationHost: StateHostFn<LegalActionGenerationHost>;
  buildPurgeableRunnerVirusPurgeAction: StateHostFn<LegalAction>;
  buildCorpForgoActionDebtAction: StateHostFn<LegalAction>;
};

export function createLegalActionHostComposition(
  host: LegalActionHostCompositionHost,
): LegalActionHostComposition {
  const actions = requiredGroup(host.actions, "actions");
  const counters = requiredGroup(host.counters, "counters");
  const hosts = requiredGroup(host.hosts, "hosts");

  const buildPurgeableRunnerVirusPurgeAction = (state: GameState) => {
    const window = state.runnerVirusPurgeWindow;
    return buildLegalAction(
      state,
      "corp",
      "purge_runner_virus_counters",
      "Runner-Virus-Counter purgen (3 Aktionen aussetzen)",
      "game_rule",
      [],
      {
        purgeModel: "future_action_debt",
        actionDebtAdded: 3,
        actionCapacityMinimumAvailableActions: window ? 0 : 1,
        ...(window
          ? {
              timingWindowId: window.windowId,
              timingFamily: window.timingFamily,
            }
          : {
              timingFamily: "corp_main_action",
            }),
      },
      { targetRequirements: [] },
    );
  };

  const buildCorpForgoActionDebtAction = (state: GameState) =>
    buildLegalAction(
      state,
      "corp",
      "forgo_action",
      "Aktionsschuld abtragen",
      "game_rule",
      [{ clicks: 1 }],
      {
        actionDebtPaid: 1,
        corpActionDebtTotalBefore: counters.corpActionDebtPending(state),
      },
      { targetRequirements: [] },
    );

  return {
    buildPurgeableRunnerVirusPurgeAction,
    buildCorpForgoActionDebtAction,
    legalActionGenerationHost: (state) => ({
      state,
      actions: {
        buildMandatoryDrawAction: () =>
          buildLegalAction(
            state,
            "corp",
            "mandatory_draw",
            "Korp Pflichtkarte ziehen",
            "game_rule",
          ),
        buildChoiceAction: (choice) => actions.buildChoiceAction(state, choice),
        buildPurgeableRunnerVirusPurgeAction: () =>
          buildPurgeableRunnerVirusPurgeAction(state),
        corpRunnerActionPaidWindowActions: () =>
          actions.corpRunnerActionPaidWindowActions(state),
        runnerRunSpecialEffectActions: () =>
          actions.runnerRunSpecialEffectActions(state),
        cardPreparationForQuote: (action) =>
          actions.cardPreparationForQuote(state, action),
        ...(actions.executeCorpProjectionAction
          ? {
              executeCorpProjectionAction: (
                action: LegalAction,
                choices?: string[],
              ) => actions.executeCorpProjectionAction!(state, action, choices),
            }
          : {}),
        resolveActivatedAbilityForQuote: (action) =>
          actions.resolveActivatedAbilityForQuote(state, action),
        installCorpRootForQuote: (action) =>
          actions.installCorpRootForQuote(state, action),
        rezCorpRootForQuote: (sourceId, action) =>
          actions.rezCorpRootForQuote(state, sourceId, action),
        ...(actions.rezCorpIceForQuote
          ? {
              rezCorpIceForQuote: (sourceId: string, action: LegalAction) =>
                actions.rezCorpIceForQuote!(state, sourceId, action),
            }
          : {}),
      },
      counters: {
        purgeableRunnerVirusCounterTotal: () =>
          counters.purgeableRunnerVirusCounterTotal(state),
      },
      hosts: {
        installCardHost: () => hosts.installCardHost(state),
        encounterSpecialWindowHost: () =>
          hosts.encounterSpecialWindowHost(state),
        corpMainActionGenerationHost: () =>
          hosts.corpMainActionGenerationHost(state),
        runnerMainActionGenerationHost: () =>
          hosts.runnerMainActionGenerationHost(state),
        runnerEncounterActionHost: () => hosts.runnerEncounterActionHost(state),
        encounterEntryHost: () => hosts.encounterEntryHost(state),
        runRezWindowHost: () => hosts.runRezWindowHost(state),
        runMovementHost: () => hosts.runMovementHost(state),
        runCardImplementationActionHost: () =>
          hosts.runCardImplementationActionHost(state),
        runnerAccessActionHost: () => hosts.runnerAccessActionHost(state),
      },
    }),
  };
}

export function configureLegalActionHostComposition(
  host: LegalActionHostCompositionHost,
): LegalActionHostComposition {
  const composition = createLegalActionHostComposition(host);
  configureLegalActionGenerationHost(composition.legalActionGenerationHost);
  return composition;
}

function requiredGroup<T>(value: T | undefined, name: string): T {
  if (!value)
    throw new Error(`LegalActionHostCompositionHost.${name} ist erforderlich.`);
  return value;
}
