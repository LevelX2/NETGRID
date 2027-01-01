import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { cardIdsForOptions } from "../choices/choice-validation";
import { runnerSaleRate } from "../install/runner-sale";
import {
  createRunnerInstalledTrashImminentEvent,
  openEventModificationWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";
import {
  type ChoiceOption,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { discardHandCard } from "../state/zone-mutation";
import { openInstalledIceTrashAttempt } from "../run/installed-ice-trash-protection";
import { assertRunnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { captureRunnerInstallationOrigin } from "../install/runner-installation-origin";
import { recordRunnerReinstallation } from "../../mechanics/runner-installation-history";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  CardRunnerEventLongtailImplementation,
  ChoiceRequest,
  GameState,
  HiddenZoneNonSearchChoiceHandlerHost,
  LegalAction,
  PlayerAction,
  RuntimeDeps,
  ServerId,
  Side,
} from "./runtime-shared";
import type { PurgeableRunnerVirusCounterType } from "@netgrid/shared";
import type { ChoiceHiddenZoneRuntimeLinks } from "./choice-hidden-zone-runtime-links";
import {
  completeRunnerProgramRigInstall,
  type RunnerProgramInstallInstancePatch,
} from "../install/runner-rig-install-finalization";
import { runnerInstallAgendaPayment } from "../install/runner-install-agenda-cost";
import { spendAgendaPointFromScoredCard } from "./runtime-bootstrap-support";
import * as nonSearchMemory from "../install/nonsearch-program-install-memory";

import { buildCanonicalPaidIceRezActions } from "../run/run-rez-window";
import { rezCard as executeRezCard } from "../rez/rez-card";
import { quoteCorpIceRezPayment } from "../payment/corp-ice-rez-payment";
import { projectForcedIceRezOptionQuote } from "../rez/forced-rez-option-quote";

export function createHiddenZoneNonSearchRuntime(
  deps: RuntimeDeps,
  links: ChoiceHiddenZoneRuntimeLinks,
): import("./hidden-zone-nonsearch-runtime-port").HiddenZoneNonSearchRuntimePort {
  const {
    installRunnerProgramFromZoneWithoutClick,
    shuffleCorpCardIntoRd,
    shuffleRunnerStack,
  } = links;

  function hiddenZoneNonSearchChoiceHandlerHost(
    state: GameState,
    legalAction: LegalAction,
    playerAction?: PlayerAction,
    output?: ChronicleOutputContext,
  ): HiddenZoneNonSearchChoiceHandlerHost {
    return {
      state,
      legalAction,
      ...(playerAction ? { playerAction } : {}),
      cards: {
        definitionFor: (cardId) => deps.definitionFor(state, cardId),
        corpUtilityForCard: (cardId) =>
          deps.cardImplementationForDefinitionId(
            deps.definitionFor(state, cardId).id,
          )?.corpUtility,
        hasCorpUtilityKind: (cardId, kind) =>
          deps.hasCorpUtilityKind(
            state,
            cardId,
            kind as Parameters<typeof deps.hasCorpUtilityKind>[2],
          ),
        mustInstance: (cardId) =>
          deps.mustInstance(state.cardInstances, cardId),
        installedResourceTrashCreditGain: (cardId) => {
          const implementation =
            deps.uniqueDirectLongtailImplementationForDefinition(
              deps.definitionFor(state, cardId).id,
            );
          return implementation?.kind === "start_turn_trash_for_credits"
            ? implementation.gainCredits
            : 2;
        },
      },
      zones: {
        discardCorpHqCard: (cardId) => discardHandCard(state, "corp", cardId),
        removeFromAllZones: (cardId) => deps.removeFromAllZones(state, cardId),
        sellInstallations: (ids, gainPerTrashed, hiddenZoneAction, sourceCardId) => {
          if (runnerSaleRate(state, sourceCardId) !== gainPerTrashed)
            throw Error("runner_sale_binding_invalid");
          const event = createRunnerInstalledTrashImminentEvent(
            state, ids, "runner_installation_sale", "ordered_batch",
          );
          event.controller = "runner";
          event.payload.saleSourceCardId = sourceCardId;
          event.payload.gainPerTrashed = gainPerTrashed;
          event.payload.hiddenZoneAction = hiddenZoneAction;
          if (ids.length && openEventModificationWindow(state, event, legalAction))
            return;
          resolveRunnerInstalledTrashImminentEvent(state, event, legalAction, []);
        },
        trashRunnerInstalledCardToHeap: (cardId) =>
          deps.trashRunnerInstalledCardToHeap(state, cardId, legalAction),
      },
      servers: {
        mustServer: (serverId) => deps.mustServer(state, serverId),
        publicServerLabel: (serverId) =>
          deps.publicServerLabel(state, serverId),
        iceChoiceLabelForSide: (cardId, visibleTo, fallback) =>
          iceChoiceLabelForSide(state, cardId, visibleTo, fallback),
      },
      callbacks: {
        hasSuccessfulHqRunThisTurn: () =>
          deps.hasSuccessfulHqRunThisTurn(state),
        spendCorpCredits: (amount) => deps.spendCredits(state, "corp", amount),
        gainRunnerCredits: (amount) => deps.credits(state, "runner", amount),
        shuffleCorpCardIntoRd: (cardId, sourceDefinitionId) =>
          shuffleCorpCardIntoRd(state, cardId, sourceDefinitionId, "operation"),
        startRunWithAutoPass: (serverId, iceId) =>
          deps.startRun(
            state,
            serverId,
            undefined,
            1,
            { secretSpendGuessRunAutoPassIceId: iceId },
            legalAction,
          ),
      },
    };
  }

  function startDerezRezzedBlackIceChoice(
    state: GameState,
    sourceCardId: string,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const targets = deps.rezzedBlackIceIds(state);
    if (targets.length === 0)
      throw new Error("Keine gerezzte Black ICE als Ziel.");
    state.pendingChoice = {
      choiceId: `card_implementation_derez_rezzed_black_ice_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("card_implementation.derez_rezzed_black_ice", {
        sourceCardId,
      }),
      prompt: "Black ICE derezzen",
      kind: "select_cards",
      options: targets.map((cardId: CardInstanceId) => {
        const definition = deps.definitionFor(state, cardId);
        const serverLabel =
          deps.publicServerLabelForCard(state, cardId) ?? "Server";
        return {
          id: `card_${cardId}`,
          label: `${definition.title} (${serverLabel})`,
          publicLabel: definition.title,
          value: cardId,
        };
      }),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function resolveDerezRezzedBlackIceChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.derez_rezzed_black_ice",
      )
    )
      throw new Error("Es ist keine Derez-Black-ICE-Choice offen.");
    const selectedId = selectedChoiceCardIds(choice, playerAction)[0];
    if (!selectedId || !deps.rezzedBlackIceIds(state).includes(selectedId))
      throw new Error("Das Ziel ist keine gerezzte Black ICE.");
    const targetDefinition = deps.definitionFor(state, selectedId);
    state.cardInstances[selectedId] = {
      ...deps.withoutVariableIceState(
        deps.mustInstance(state.cardInstances, selectedId),
      ),
      faceup: false,
      rezzed: false,
    };
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "derez_black_ice",
      derezzedCount: 1,
      targetCardDefinitionId: targetDefinition.id,
    };
  }

  function startPayRezCostToTrashRezzedIceChoice(
    state: GameState,
    sourceCardId: string,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const targets = deps
      .affordableRezzedInstalledIceIdsForRunner(state)
      .filter((id) => !runnerTrashBlockedInFort(state, id));
    if (targets.length === 0)
      throw new Error("Keine bezahlbare gerezzte ICE als Ziel.");
    state.pendingChoice = {
      choiceId: `card_implementation_pay_rez_cost_trash_rezzed_ice_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource(
        "card_implementation.pay_rez_cost_trash_rezzed_ice",
        { sourceCardId, stateVersion: state.stateVersion + 1 },
      ),
      prompt: "Gerezzte ICE trashen",
      kind: "select_cards",
      options: targets.map((cardId: CardInstanceId) => {
        const definition = deps.definitionFor(state, cardId);
        const serverLabel =
          deps.publicServerLabelForCard(state, cardId) ?? "Server";
        return {
          id: `card_${cardId}`,
          label: `${definition.title} (${serverLabel})`,
          publicLabel: `${definition.title} (${serverLabel})`,
          value: cardId,
        };
      }),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function resolvePayRezCostToTrashRezzedIceChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    assertRunnerMayTrashCorpCards(state);
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.pay_rez_cost_trash_rezzed_ice",
      )
    )
      throw new Error("Es ist keine Pay-Rez-Cost-Trash-Choice offen.");
    if (!deps.hasSuccessfulHqRunThisTurn(state))
      throw new Error(
        "Diese Choice benoetigt einen erfolgreichen HQ-Run in diesem Zug.",
      );
    const selectedId = selectedChoiceCardIds(choice, playerAction)[0];
    if (
      !selectedId ||
      !deps.rezzedInstalledIceIds(state).includes(selectedId) ||
      runnerTrashBlockedInFort(state, selectedId)
    )
      throw new Error("Das Ziel ist keine gerezzte installierte ICE.");
    const rezCost = deps.rezCostForCard(state, selectedId);
    if (state.runner.credits < rezCost)
      throw new Error(
        "Der Runner kann die Rez-Kosten fuer diese Choice nicht zahlen.",
      );
    const definition = deps.definitionFor(state, selectedId);
    const serverLabel =
      deps.publicServerLabelForCard(state, selectedId) ?? "Server";
    const icePositionLabel =
      publicIcePositionLabelForCard(state, selectedId) ?? serverLabel;
    deps.spendCredits(state, "runner", rezCost);
    delete state.pendingChoice;
    const originId = readChoiceBindings(
      choice.source,
      "card_implementation.pay_rez_cost_trash_rezzed_ice",
    )?.sourceCardId;
    if (!originId) throw Error("ice_trash_attempt_origin_missing");
    const suspended = openInstalledIceTrashAttempt(
      state,
      legalAction,
      selectedId,
      deps.definitionFor(state, originId).id,
    );
    if (!suspended)
      deps.trashCorpInstalledCardToArchives(state, selectedId, legalAction);
    const trashed = state.corp.archives.includes(selectedId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility:
        "successful_hq_run_pay_rez_cost_trash_rezzed_ice",
      rezCostPaid: rezCost,
      runnerCreditsAfter: state.runner.credits,
      trashedCount: trashed ? 1 : 0,
      targetCardDefinitionId: definition.id,
      targetServerLabel: serverLabel,
      targetIcePositionLabel: icePositionLabel,
    };
  }

  function publicIcePositionLabelForCard(
    state: GameState,
    cardId: string | undefined,
  ): string | undefined {
    if (!cardId) return undefined;
    const zone = state.cardInstances[cardId]?.zone;
    const serverId = zone && "serverId" in zone ? zone.serverId : undefined;
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    const serverLabel = deps.publicServerLabel(state, serverId);
    if (!server || !serverLabel) return serverLabel;
    const iceIndex = server.ice.indexOf(cardId);
    return iceIndex >= 0
      ? `ICE ${iceIndex + 1} in ${serverLabel}`
      : `ICE in ${serverLabel}`;
  }

  function publicIceSelectionLabelForCard(
    state: GameState,
    cardId: string | undefined,
  ): string | undefined {
    if (!cardId) return undefined;
    return publicIcePositionLabelForCard(state, cardId);
  }

  function publicInstalledIceSlotForCard(
    state: GameState,
    cardId: string,
  ): { targetServerId: ServerId; targetIcePosition: number } | undefined {
    const zone = state.cardInstances[cardId]?.zone;
    const serverId = zone && "serverId" in zone ? zone.serverId : undefined;
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server || serverId === undefined) return undefined;
    const targetIcePosition = server.ice.indexOf(cardId);
    return targetIcePosition >= 0
      ? { targetServerId: serverId, targetIcePosition }
      : undefined;
  }

  function startCorpChoiceRezOrTrashIceChoice(
    state: GameState,
    sourceCardId: string,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const targets = deps.unrezzedInstalledIceIds(state);
    if (targets.length === 0)
      throw new Error("Kein installiertes, ungerezztes ICE als Ziel.");
    state.pendingChoice = {
      choiceId: `card_implementation_corp_choice_rez_or_trash_ice_target_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource(
        "card_implementation.corp_choice_rez_or_trash_ice_target",
        { sourceCardId, stateVersion: state.stateVersion + 1 },
      ),
      prompt: "ICE für Rez-/Trash-Entscheidung wählen",
      kind: "select_cards",
      options: targets.map((cardId: CardInstanceId, index: number) => {
        const iceLabel = publicIceSelectionLabelForCard(state, cardId) ?? "ICE";
        const slot = publicInstalledIceSlotForCard(state, cardId);
        return {
          id: `ice_${index + 1}`,
          label: iceLabel,
          publicLabel: iceLabel,
          value: cardId,
          ...(slot ? { metadata: slot } : {}),
        };
      }),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function forcedRezActions(
    state: GameState,
    iceId: CardInstanceId,
  ): LegalAction[] {
    return buildCanonicalPaidIceRezActions(
      deps.runRezWindowHostForState(state),
      iceId,
    ).map((action) => ({
      ...action,
      payload: {
        ...(action.payload ?? {}),
        forcedRezOrTrashEffect: true,
      },
    }));
  }

  function resolveCorpChoiceRezOrTrashIceTargetChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.corp_choice_rez_or_trash_ice_target",
      )
    )
      throw new Error("Es ist keine Rez-oder-Trash-Ziel-Choice offen.");
    const selectedId = selectedChoiceCardIds(choice, playerAction)[0];
    if (
      !selectedId ||
      !deps.unrezzedInstalledIceIds(state).includes(selectedId)
    )
      throw new Error("Das Ziel ist kein installiertes, ungerezztes ICE.");
    const serverLabel =
      deps.publicServerLabelForCard(state, selectedId) ?? "Server";
    const icePositionLabel =
      publicIcePositionLabelForCard(state, selectedId) ?? serverLabel;
    const choiceTargetLabel = icePositionLabel || "ICE";
    const rezActions = forcedRezActions(state, selectedId);
    const choiceId = `card_implementation_corp_choice_rez_or_trash_ice_decision_${state.stateVersion + 1}`;
    const decisionSource = bindChoiceSource(
      "card_implementation.corp_choice_rez_or_trash_ice_decision",
      { targetIceId: selectedId, stateVersion: state.stateVersion + 1 },
    );
    state.pendingChoice = {
      choiceId,
      side: "corp",
      source: decisionSource,
      prompt: `Rez-oder-Trash-Entscheidung für ${choiceTargetLabel}`,
      presentationKey: "rez_or_trash_ice",
      kind: "select_option",
      options: [
        ...rezActions.map((action, index): ChoiceOption => {
          const optionId =
            rezActions.length === 1
              ? "rez_ice"
              : (`rez_ice_${index + 1}` as const);
          const payment = quoteCorpIceRezPayment(state, action);
          const variable = !!action.payload?.variableRezKind;
          return {
            id: optionId,
            label: action.label,
            publicLabel: `${choiceTargetLabel} gerezzt`,
            value: optionId,
            metadata: {
              cardTitle: choiceTargetLabel,
              targetCardInstanceId: selectedId,
              optionKind: "rez",
            },
            ...(payment &&
            !payment.derezDiscount &&
            (variable || payment.creditCost > payment.regularCreditsAvailable)
              ? {
                  forcedIceRezPayment: {
                    choiceId,
                    choiceSource: decisionSource,
                    optionId,
                    payment: {
                      ...payment,
                      stateVersion: state.stateVersion + 1,
                    },
                  },
                }
              : {}),
            ...(variable && !payment
              ? {
                  forcedIceRezQuote: projectForcedIceRezOptionQuote(
                    state,
                    selectedId,
                    action,
                    { choiceId, choiceSource: decisionSource, optionId },
                    deps.rezCardHost,
                  ),
                }
              : {}),
          };
        }),
        {
          id: "trash_ice",
          label: `${choiceTargetLabel} trashen`,
          publicLabel: `${choiceTargetLabel} getrasht`,
          value: "trash_ice",
          metadata: {
            cardTitle: choiceTargetLabel,
            targetCardInstanceId: selectedId,
            optionKind: "trash",
          },
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "force_rez_or_trash_ice",
      targetServerLabel: serverLabel,
      targetIcePositionLabel: icePositionLabel,
      targetVisibility: "installed_ice_position",
    };
  }

  function resolveCorpChoiceRezOrTrashIceDecisionChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.corp_choice_rez_or_trash_ice_decision",
      )
    )
      throw new Error("Es ist keine Rez-oder-Trash-Korp-Choice offen.");
    const targetIceId = readChoiceBindings(
      choice.source,
      "card_implementation.corp_choice_rez_or_trash_ice_decision",
    )?.targetIceId;
    if (
      !targetIceId ||
      !deps.unrezzedInstalledIceIds(state).includes(targetIceId)
    )
      throw new Error("Das Ziel ist kein installiertes, ungerezztes ICE mehr.");
    const selected =
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    const definition = deps.definitionFor(state, targetIceId);
    const serverLabel =
      deps.publicServerLabelForCard(state, targetIceId) ?? "Server";
    const icePositionLabel =
      publicIcePositionLabelForCard(state, targetIceId) ?? serverLabel;
    if (selected === "rez_ice" || selected.startsWith("rez_ice_")) {
      const rezActions = forcedRezActions(state, targetIceId);
      const selectedIndex =
        selected === "rez_ice"
          ? 0
          : Number.parseInt(selected.slice("rez_ice_".length), 10) - 1;
      const rezAction = rezActions[selectedIndex];
      const offered = choice.options.find((option) => option.id === selected);
      const bound = offered?.forcedIceRezPayment;
      if (
        !rezAction ||
        !offered ||
        (rezAction.payload?.variableRezKind &&
          !offered.forcedIceRezQuote &&
          !bound) ||
        (offered.forcedIceRezQuote &&
          offered.forcedIceRezQuote.rezActionId !== rezAction.actionId) ||
        (bound &&
          (bound.optionId !== selected ||
            bound.choiceId !== choice.choiceId ||
            bound.choiceSource !== choice.source ||
            JSON.stringify(bound.payment) !==
              JSON.stringify(quoteCorpIceRezPayment(state, rezAction))))
      )
        throw new Error("Die gewählte Rez-Option ist nicht mehr legal.");
      const rezCost = rezAction.costs[0]?.credits ?? 0;
      legalAction.payload = {
        ...legalAction.payload,
        corpIceRezOriginChoiceSource: choice.source,
      };
      delete state.pendingChoice;
      executeRezCard(deps.rezCardHost(state), targetIceId, false, rezAction, {
        runContinuation: "none",
        originAction: legalAction,
      });
      const rezPayload = { ...(rezAction.payload ?? {}) };
      delete rezPayload.forcedRezOrTrashEffect;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...rezPayload,
        v1922RunnerEventAbility: "force_rez_or_trash_ice",
        corpDecision: "rez_ice",
        rezCostPaid: rezCost,
        targetCardDefinitionId: definition.id,
        targetServerLabel: serverLabel,
        targetIcePositionLabel: icePositionLabel,
      };
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        ...(rezAction.resolvedEffects ?? []),
      ];
      return;
    }
    if (selected !== "trash_ice")
      throw new Error("Die Rez-oder-Trash-Korp-Entscheidung ist ungueltig.");
    const targetWasKnownToRunner =
      deps.mustInstance(state.cardInstances, targetIceId).faceup === true;
    deps.trashCorpInstalledCardToArchives(state, targetIceId);
    if (!targetWasKnownToRunner) {
      state.cardInstances[targetIceId] = {
        ...deps.mustInstance(state.cardInstances, targetIceId),
        faceup: false,
        rezzed: false,
      };
    }
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "force_rez_or_trash_ice",
      corpDecision: "trash_ice",
      trashedCount: 1,
      ...(targetWasKnownToRunner
        ? { targetCardDefinitionId: definition.id }
        : {}),
      targetServerLabel: serverLabel,
      targetIcePositionLabel: icePositionLabel,
      targetVisibility: targetWasKnownToRunner
        ? "public_installed_ice"
        : "hidden_installed_ice_position",
    };
  }

  function startTrashUnrezzedIceChoice(
    state: GameState,
    sourceCardId: string,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const targets = deps
      .unrezzedInstalledIceIds(state)
      .filter((id) => !runnerTrashBlockedInFort(state, id));
    if (targets.length === 0) throw new Error("Keine unrezzte ICE als Ziel.");
    state.pendingChoice = {
      choiceId: `card_implementation_trash_unrezzed_ice_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("card_implementation.trash_unrezzed_ice", {
        sourceCardId,
        stateVersion: state.stateVersion + 1,
      }),
      prompt: "Unrezzte ICE trashen",
      kind: "select_cards",
      options: targets.map((cardId: CardInstanceId, index: number) => {
        const iceLabel = publicIceSelectionLabelForCard(state, cardId) ?? "ICE";
        const slot = publicInstalledIceSlotForCard(state, cardId);
        return {
          id: `ice_${index + 1}`,
          label: iceLabel,
          publicLabel: iceLabel,
          value: cardId,
          ...(slot ? { metadata: slot } : {}),
        };
      }),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function resolveTrashUnrezzedIceChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    assertRunnerMayTrashCorpCards(state);
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(choice.source, "card_implementation.trash_unrezzed_ice")
    )
      throw new Error("Es ist keine Trash-Unrezzed-ICE-Choice offen.");
    if (!deps.hasSuccessfulHqRunThisTurn(state))
      throw new Error(
        "Diese Choice benoetigt einen erfolgreichen HQ-Run in diesem Zug.",
      );
    const selectedId = selectedChoiceCardIds(choice, playerAction)[0];
    if (
      !selectedId ||
      !deps.unrezzedInstalledIceIds(state).includes(selectedId) ||
      runnerTrashBlockedInFort(state, selectedId)
    )
      throw new Error("Das Ziel ist keine unrezzte installierte ICE.");
    const definition = deps.definitionFor(state, selectedId);
    const serverLabel =
      deps.publicServerLabelForCard(state, selectedId) ?? "Server";
    delete state.pendingChoice;
    const originId = readChoiceBindings(
      choice.source,
      "card_implementation.trash_unrezzed_ice",
    )?.sourceCardId;
    if (!originId) throw Error("ice_trash_attempt_origin_missing");
    const suspended = openInstalledIceTrashAttempt(
      state,
      legalAction,
      selectedId,
      deps.definitionFor(state, originId).id,
    );
    if (!suspended)
      deps.trashCorpInstalledCardToArchives(state, selectedId, legalAction);
    const trashed = state.corp.archives.includes(selectedId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "successful_hq_run_trash_unrezzed_ice",
      targetVisibility: "installed_ice_position",
      targetServerLabel: serverLabel,
      trashedCount: trashed ? 1 : 0,
      ...(trashed ? { targetCardDefinitionId: definition.id } : {}),
    };
  }

  function startPaidSourceReturnToGripChoice(
    state: GameState,
    sourceCardId: string,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    state.pendingChoice = {
      choiceId: `card_implementation_paid_source_return_to_grip_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource(
        "card_implementation.paid_source_return_to_grip",
        { sourceCardId },
      ),
      prompt: "Quelle zuruecknehmen?",
      presentationKey: "paid_source_return",
      kind: "select_option",
      options: [
        {
          id: "leave_in_heap",
          label: "Im Heap lassen",
          publicLabel: "Nicht zurueckgenommen",
          value: "leave_in_heap",
        },
        {
          id: "pay_1_return_to_grip",
          label: "1 Credit zahlen und zuruecknehmen",
          publicLabel: "Zurueckgenommen",
          value: "pay_1_return_to_grip",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function resolvePaidSourceReturnToGripChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.paid_source_return_to_grip",
      )
    )
      throw new Error("Es ist keine Ruecknahme-Choice offen.");
    const sourceCardId = readChoiceBindings(
      choice.source,
      "card_implementation.paid_source_return_to_grip",
    )?.sourceCardId;
    if (!sourceCardId)
      throw new Error("Die Ruecknahme-Choice hat keine Quellkarte.");
    const selectedOptionIds = Array.isArray(
      playerAction.selectedChoices?.selectedOptionIds,
    )
      ? playerAction.selectedChoices.selectedOptionIds.map((optionId) =>
          String(optionId),
        )
      : [];
    const selectedOptionId = selectedOptionIds[0] ?? "";
    if (selectedOptionId === "pay_1_return_to_grip") {
      if (!isPlayedRunnerPrepSource(state, sourceCardId))
        throw new Error("Die Quellkarte liegt nicht im Heap.");
      if (state.runner.credits < 1)
        throw new Error("Der Runner kann die Ruecknahme nicht bezahlen.");
      deps.spendCredits(state, "runner", 1);
      deps.removeFromAllZones(state, sourceCardId);
      state.runner.grip.push(sourceCardId);
      state.cardInstances[sourceCardId] = {
        ...deps.mustInstance(state.cardInstances, sourceCardId),
        faceup: true,
        zone: { side: "runner", zone: "grip" },
      };
    }
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "remove_tag_optional_return",
      returnDecision: selectedOptionId,
      returnedToGrip: selectedOptionId === "pay_1_return_to_grip",
      paidCredits: selectedOptionId === "pay_1_return_to_grip" ? 1 : 0,
      runnerCreditsAfter: state.runner.credits,
    };
  }

  function completeHiddenZoneRunnerProgramInstall(
    state: GameState,
    cardId: CardInstanceId,
    definition: CardDefinition,
    instancePatch?: RunnerProgramInstallInstancePatch,
  ): void {
    completeRunnerProgramRigInstall({
      state,
      cardId,
      definition,
      usesMemory: true,
      mustInstance: (targetCardId) =>
        deps.mustInstance(state.cardInstances, targetCardId),
      setCardCounter: (targetCardId, counterType, amount) =>
        deps.setCardCounter(state, targetCardId, counterType, amount),
      addCardCounter: (targetCardId, counterType, amount) =>
        deps.addCardCounter(state, targetCardId, counterType, amount),
      shouldLoadLegacyRecurringCredits: deps.shouldLoadLegacyRecurringCredits,
      ...(instancePatch ? { instancePatch } : {}),
    });
  }

  function resolveIncubatorTransformChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): void {
    const choice = state.pendingChoice;
    if (!choice || !isChoiceSourceOf(choice.source, "v191.incubator_transform"))
      throw new Error("Es ist keine Incubator-Choice offen.");
    const selectedId =
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    const selectedOption = choice.options.find(
      (option) => option.id === selectedId,
    );
    if (!selectedOption || typeof selectedOption.value !== "string")
      throw new Error("Die Incubator-Auswahl ist ungültig.");

    const value = selectedOption.value;
    if (value.startsWith("card:")) {
      const cardId = value.slice("card:".length);
      if (!cardId || !state.cardInstances[cardId])
        throw new Error("Der gewählte Karten-Counter ist ungültig.");
      const available = deps.cardCounter(state, cardId, "virus");
      if (available <= 0)
        throw new Error(
          "Der gewählte Karten-Counter ist nicht mehr verfügbar.",
        );
      deps.spendCardCounter(state, cardId, "virus", 1);
      deps.addCardCounter(state, cardId, "virus", 2);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "incubator_transform",
        incubatorTargetKind: "card",
      };
    } else if (value.startsWith("corp_pool:")) {
      const counterType = value.slice(
        "corp_pool:".length,
      ) as PurgeableRunnerVirusCounterType;
      const available = Math.max(
        0,
        Math.floor(
          state.purgeableRunnerVirusCounters?.corp?.[counterType] ?? 0,
        ),
      );
      if (available <= 0)
        throw new Error(
          "Der gewählte gemeinsame Corp-Virus-Counter ist nicht mehr verfügbar.",
        );
      state.purgeableRunnerVirusCounters = {
        ...(state.purgeableRunnerVirusCounters ?? {}),
        corp: {
          ...(state.purgeableRunnerVirusCounters?.corp ?? {}),
          [counterType]: available + 1,
        },
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "incubator_transform",
        incubatorTargetKind: "shared_corp_pool",
      };
    } else if (value.startsWith("pox:")) {
      const serverId = value.slice("pox:".length) as Exclude<
        ServerId,
        "new_remote"
      >;
      const available = deps.poxCountersForServer(state, serverId);
      if (available <= 0)
        throw new Error("Der gewählte Pox-Counter ist nicht mehr verfügbar.");
      state.poxCountersByServer = {
        ...(state.poxCountersByServer ?? {}),
        [serverId]: available + 1,
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "incubator_transform",
        incubatorTargetKind: "server",
      };
    } else if (value.startsWith("fait:")) {
      const serverId = value.slice("fait:".length) as Exclude<
        ServerId,
        "new_remote"
      >;
      deps.mustServer(state, serverId);
      const available = Math.max(
        0,
        Math.floor(state.serverAgendaCostCountersByServer?.[serverId] ?? 0),
      );
      if (available <= 0)
        throw new Error("Der gewählte Fait-Counter ist nicht mehr verfügbar.");
      state.serverAgendaCostCountersByServer = {
        ...(state.serverAgendaCostCountersByServer ?? {}),
        [serverId]: available + 1,
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "incubator_transform",
        incubatorTargetKind: "server",
      };
    } else {
      throw new Error("Die Incubator-Auswahl hat einen ungültigen Targettyp.");
    }

    const flags = deps.ensureRunnerTurnFlags(state);
    const remaining = Math.max(
      0,
      Math.floor((flags.incubatorPendingTransforms ?? 0) - 1),
    );
    flags.incubatorPendingTransforms = remaining;
    delete state.pendingChoice;
    if (remaining > 0) {
      deps.startIncubatorTransformChoice(state);
      return;
    }
    deps.applyRunnerStartOfTurnEffects(state, undefined, undefined, undefined, undefined, output);
  }

  function resolveCardImplementationAccessPaymentChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    deps.resolveAccessPaymentChoice(
      deps.accessEffectHandlerHost(state, legalAction),
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "",
    );
  }

  function resolveRunnerProgramReturnChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    deps.resolveAccessInstalledRunnerProgramReturnChoice(
      deps.accessEffectHandlerHost(state, legalAction),
      deps.selectedChoiceIds(playerAction.selectedChoices),
    );
  }

  function selectedChoiceCardIds(
    choice: ChoiceRequest,
    playerAction: PlayerAction,
  ): CardInstanceId[] {
    return cardIdsForOptions(
      choice,
      deps.selectedChoiceIds(playerAction.selectedChoices),
    );
  }

  function iceChoiceLabelForSide(
    state: GameState,
    cardId: CardInstanceId,
    visibleTo: Side,
    fallback: string,
  ): { label: string; publicLabel: string } {
    const instance = deps.mustInstance(state.cardInstances, cardId);
    const definition = deps.definitionFor(state, cardId);
    if (visibleTo === "corp" || instance.rezzed || instance.faceup) {
      return { label: definition.title, publicLabel: definition.title };
    }
    return { label: fallback, publicLabel: fallback };
  }

  const RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_CHOICE_SOURCE =
    "card_implementation.runner_installed_connection_trash_bad_publicity";
  const RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_ACTION =
    "card_implementation_runner_installed_connection_trash_bad_publicity";

  type TrashInstalledRunnerConnectionsThenAddBadPublicityImplementation =
    Extract<
      CardRunnerEventLongtailImplementation,
      { kind: "trash_installed_runner_connections_then_add_bad_publicity" }
    >;

  function installedRunnerConnectionIds(state: GameState): CardInstanceId[] {
    return deps.runnerInstalledCardIds(state).filter((cardId) => {
      const definition = deps.definitionFor(state, cardId);
      return (
        definition.type === "resource" &&
        deps.cardHasSubtype(definition, "connection")
      );
    });
  }

  function canPlayTrashInstalledRunnerConnectionsThenAddBadPublicity(
    state: GameState,
    implementation: TrashInstalledRunnerConnectionsThenAddBadPublicityImplementation,
  ): boolean {
    return installedRunnerConnectionIds(state).length >= implementation.count;
  }

  function resolveTrashInstalledRunnerConnectionsThenAddBadPublicityEvent(
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinitionId,
    implementation: TrashInstalledRunnerConnectionsThenAddBadPublicityImplementation,
  ): void {
    if (
      implementation.kind !==
        "trash_installed_runner_connections_then_add_bad_publicity" ||
      implementation.count !== 2 ||
      implementation.badPublicity !== 1 ||
      implementation.visibility !== "hidden_info_barrier"
    )
      throw new Error("Runner-Connection-Trash-Implementation ist ungueltig.");
    if (
      !canPlayTrashInstalledRunnerConnectionsThenAddBadPublicity(
        state,
        implementation,
      )
    )
      throw new Error(
        "Es sind nicht genug installierte Connections vorhanden.",
      );
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const sourceCardId = String(
      legalAction.payload?.cardId ?? "",
    ) as CardInstanceId;
    if (!sourceCardId || !isPlayedRunnerPrepSource(state, sourceCardId))
      throw new Error("Die Runner-Event-Quelle liegt nicht im Heap.");

    const eligible = installedRunnerConnectionIds(state).sort();
    const choiceStateVersion = state.stateVersion + 1;
    state.pendingChoice = {
      choiceId: `card_impl_runner_connection_trash_${choiceStateVersion}`,
      side: "runner",
      source: bindChoiceSource(
        RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_CHOICE_SOURCE,
        {
          sourceCardId,
          sourceDefinitionId,
          count: implementation.count,
          stateVersion: choiceStateVersion,
        },
      ),
      prompt: "Zwei installierte Connections trashen",
      kind: "select_cards",
      options: eligible.map((cardId) => ({
        id: `card_${cardId}`,
        label: deps.definitionFor(state, cardId).title,
        value: cardId,
      })),
      minSelections: implementation.count,
      maxSelections: implementation.count,
      stateVersion: choiceStateVersion,
      visibility: "hidden_info_barrier",
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_ACTION,
      sourceDefinitionId,
      requiredConnectionTrashCount: implementation.count,
      eligibleConnectionCount: eligible.length,
      installedConnectionTrashChoiceOpened: true,
    };
  }

  function installRunnerGripCardWithTemporaryCredits(
    state: GameState,
    cardId: CardInstanceId,
    temporaryCredits: number,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ) {
    if (!state.runner.grip.includes(cardId))
      throw new Error("Die gewaehlte Karte liegt nicht auf der Hand.");
    const definition = deps.definitionFor(state, cardId);
    if (definition.type !== "program" && definition.type !== "hardware")
      throw new Error(
        "Die gewaehlte Karte ist kein Programm oder keine Hardware.",
      );

    if (
      definition.type === "program" &&
      state.runner.memoryUsed + (definition.memoryCost ?? 0) >
        deps.runnerMemoryLimit(state)
    )
      throw new Error("Der Runner hat nicht genug freien Speicher.");
    const installCost = runnerInstallCreditCost(state, cardId);
    const temporarySpent = Math.min(temporaryCredits, installCost);
    const runnerPaid = installCost - temporarySpent;
    if (state.runner.credits < runnerPaid)
      throw new Error(
        "Der Runner kann die Installationskosten nicht bezahlen.",
      );
    const agendaPayment = runnerInstallAgendaPayment(state, cardId);
    if (agendaPayment) {
      spendAgendaPointFromScoredCard(state, agendaPayment.spentAgendaCardId);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...agendaPayment,
        agendaPointCostPaid: agendaPayment.installAgendaPointCost,
      };
    }
    if (runnerPaid > 0) deps.spendCredits(state, "runner", runnerPaid);
    // The selected hand-install choice has been validated and paid.
    // Any on_install continuation owns a new choice, not this completed one.
    delete state.pendingChoice;
    const origin = captureRunnerInstallationOrigin(state, cardId);
    deps.removeFromAllZones(state, cardId);
    if (definition.type === "program") {
      completeHiddenZoneRunnerProgramInstall(state, cardId, definition);
    } else {
      state.runner.rig.hardware.push(cardId);
      state.cardInstances[cardId] = {
        ...deps.mustInstance(state.cardInstances, cardId),
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      };
    }
    recordRunnerReinstallation(state, cardId, definition, origin);
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_install",
      undefined,
      undefined,
      output,
    );
    return { definition, temporarySpent, runnerPaid };
  }

  function resolveGripInstallTemporaryCreditChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.pro018_grip_install_temporary_credits",
      )
    )
      throw new Error(
        "Für PRO018 ist keine Auswahl zum Installieren aus der Hand offen.",
      );
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "card_implementation.pro018_grip_install_temporary_credits",
    );
    if (!bindings)
      throw new Error("Die Temporary-Install-Choice ist ungültig.");
    const { sourceDefinitionId, temporaryCredits } = bindings;
    const selectedIds = selectedChoiceCardIds(choice, playerAction);
    if (selectedIds.length !== 1)
      throw new Error("Genau eine Karte muss gewaehlt werden.");
    const selectedId = selectedIds[0];
    if (!selectedId) throw new Error("Genau eine Karte muss gewaehlt werden.");
    if (
      nonSearchMemory.deferNonSearchProgramInstallForMemory(
        nonSearchProgramInstallMemoryHost,
        state,
        choice,
        selectedId,
        legalAction,
      )
    )
      return;
    const { definition, temporarySpent, runnerPaid } =
      installRunnerGripCardWithTemporaryCredits(
        state,
        selectedId,
        temporaryCredits,
        legalAction,
        output,
      );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "pro018_grip_install_temporary_credits",
      choiceVisibility: "runner_private",
      sourceDefinitionId,
      installedCardDefinitionId: definition.id,
      temporaryCreditsProvided: temporaryCredits,
      temporaryCreditsSpent: temporarySpent,
      temporaryCreditsReturned: temporaryCredits - temporarySpent,
      installCostPaid: runnerPaid,
      runnerCreditsAfter: state.runner.credits,
    };
  }

  function resolveStackInstallRunCleanupChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.pro018_stack_install_run_cleanup",
      )
    )
      throw new Error("Es ist keine PRO018-Stack-Install-Choice offen.");
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "card_implementation.pro018_stack_install_run_cleanup",
    );
    if (!bindings)
      throw new Error("Die Temporary-Install-Choice ist ungültig.");
    const { sourceCardId, sourceDefinitionId, serverId } = bindings;
    const selectedIds = selectedChoiceCardIds(choice, playerAction);
    if (selectedIds.length !== 1)
      throw new Error("Genau ein Programm muss gewaehlt werden.");
    const selectedId = selectedIds[0];
    if (!selectedId)
      throw new Error("Genau ein Programm muss gewaehlt werden.");
    const definition = deps.definitionFor(state, selectedId);
    if (
      nonSearchMemory.deferNonSearchProgramInstallForMemory(
        nonSearchProgramInstallMemoryHost,
        state,
        choice,
        selectedId,
        legalAction,
      )
    )
      return;
    const installCostPenalty = definition.installCost ?? 0;
    const installed = installRunnerProgramFromZoneWithoutClick(
      state,
      selectedId,
      "stack",
      "free",
      legalAction,
      undefined,
      output,
    );
    if (!installed)
      throw new Error("Das Programm kann nicht installiert werden.");
    shuffleRunnerStack(state, [38, choice.stateVersion]);
    delete state.pendingChoice;

    deps.startRun(
      state,
      serverId,
      undefined,
      1,
      {
        testSpinTemporaryInstall: {
          cardId: selectedId,
          sourceCardId,
          sourceDefinitionId,
          installCostPenalty,
        },
      },
      legalAction,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "pro018_stack_install_run_cleanup",
      choiceVisibility: "runner_private",
      sourceDefinitionId,
      publicRevealDefinitionId: definition.id,
      installedProgramDefinitionId: definition.id,
      shufflePerformed: true,
      shuffled: true,
      randomCounterAfter: state.randomCounter,
      searchedInstallRunStarted: true,
      serverId,
    };
  }

  const nonSearchProgramInstallMemoryHost: nonSearchMemory.NonSearchProgramInstallMemoryHost =
    {
      definitionFor: (state, cardId) => deps.definitionFor(state, cardId),
      runnerMemoryLimit: (state) => deps.runnerMemoryLimit(state),
      runnerProgramUsesMemory: (state, cardId) =>
        deps.runnerProgramUsesMemory(state, cardId),
      trashRunnerInstalledCardToHeap: (state, cardId) =>
        deps.trashRunnerInstalledCardToHeap(state, cardId),
      continueGripInstall: resolveGripInstallTemporaryCreditChoice,
      continueStackInstall: resolveStackInstallRunCleanupChoice,
    };

  function resolveRunnerInstalledConnectionTrashBadPublicityChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_CHOICE_SOURCE,
      )
    )
      throw new Error("Es ist keine Runner-Connection-Trash-Choice offen.");
    const bindings = readCompleteChoiceBindings(
      choice.source,
      RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_CHOICE_SOURCE,
    );
    if (!bindings)
      throw new Error("Die Runner-Connection-Trash-Choice ist ungueltig.");
    const { sourceCardId, sourceDefinitionId, count } = bindings;
    if (!isPlayedRunnerPrepSource(state, sourceCardId))
      throw new Error(
        "Die Runner-Connection-Trash-Choice gehoert nicht zur gespielten Karte.",
      );
    const sourceDefinition = deps.definitionFor(state, sourceCardId);
    const implementation =
      deps.runnerEventLongtailForDefinition(sourceDefinition);
    if (
      sourceDefinition.id !== sourceDefinitionId ||
      implementation?.kind !==
        "trash_installed_runner_connections_then_add_bad_publicity" ||
      implementation.count !== count
    )
      throw new Error(
        "Die Runner-Connection-Trash-Choice gehoert nicht zur gespielten Karte.",
      );

    const selectedIds = selectedChoiceCardIds(choice, playerAction);
    if (
      selectedIds.length !== count ||
      new Set(selectedIds).size !== selectedIds.length
    )
      throw new Error(
        "Genau zwei unterschiedliche Connections muessen gewaehlt werden.",
      );
    const eligible = new Set(installedRunnerConnectionIds(state));
    for (const cardId of selectedIds) {
      if (!eligible.has(cardId))
        throw new Error(
          "Eine gewaehlte Karte ist keine installierte Connection.",
        );
    }
    const trashedCardDefinitionIds = selectedIds.map(
      (cardId) => deps.definitionFor(state, cardId).id,
    );

    delete state.pendingChoice;
    for (const cardId of selectedIds)
      deps.trashRunnerInstalledCardToHeap(state, cardId, legalAction);

    const result = deps.executeCardImplementationEffects(
      state,
      {
        sourceCardId,
        sourceDefinitionId,
        sourceTitle: sourceDefinition.title,
        controller: "runner",
      },
      [
        {
          kind: "add_bad_publicity",
          amount: implementation.badPublicity,
          visibility: "public",
        },
      ],
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_ACTION,
      sourceDefinitionId,
      trashedCount: selectedIds.length,
      installedConnectionTrashCount: selectedIds.length,
      trashedCardDefinitionIds: trashedCardDefinitionIds.join(","),
      installedConnectionTrashChoiceResolved: true,
      ...result.publicPayload,
    };
    deps.appendResolvedEffectsToPayload(legalAction, result.resolvedEffects);
  }

  return {
    RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_ACTION,
    canPlayTrashInstalledRunnerConnectionsThenAddBadPublicity,
    hiddenZoneNonSearchChoiceHandlerHost,
    iceChoiceLabelForSide,
    installedRunnerConnectionIds,

    publicIcePositionLabelForCard,
    publicIceSelectionLabelForCard,
    resolveDerezRezzedBlackIceChoice,
    resolveCardImplementationAccessPaymentChoice,
    resolvePayRezCostToTrashRezzedIceChoice,
    resolveCorpChoiceRezOrTrashIceDecisionChoice,
    resolveCorpChoiceRezOrTrashIceTargetChoice,
    resolveGripInstallTemporaryCreditChoice,
    resolveNonSearchProgramInstallMemoryChoice: (
      state: GameState,
      action: LegalAction,
      playerAction: PlayerAction,
      output?: ChronicleOutputContext,
    ) =>
      nonSearchMemory.resolveNonSearchProgramInstallMemoryChoice(
        { ...nonSearchProgramInstallMemoryHost,
          continueGripInstall: (s, a, p) => resolveGripInstallTemporaryCreditChoice(s, a, p, output),
          continueStackInstall: (s, a, p) => resolveStackInstallRunCleanupChoice(s, a, p, output),
        },
        state,
        action,
        playerAction,
      ),
    resolveIncubatorTransformChoice,
    resolvePaidSourceReturnToGripChoice,
    resolveRunnerProgramReturnChoice,
    resolveRunnerInstalledConnectionTrashBadPublicityChoice,
    resolveTrashUnrezzedIceChoice,
    resolveStackInstallRunCleanupChoice,
    resolveTrashInstalledRunnerConnectionsThenAddBadPublicityEvent,
    selectedChoiceCardIds,
    selectedChoiceCardIdsForChoice: selectedChoiceCardIds,
    startDerezRezzedBlackIceChoice,
    startPayRezCostToTrashRezzedIceChoice,
    startCorpChoiceRezOrTrashIceChoice,
    startPaidSourceReturnToGripChoice,
    startTrashUnrezzedIceChoice,
  };
}
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
