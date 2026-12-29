import { resumeVirusLooks } from "../turn/runner-start-virus-look";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type CorpServer,
  type GameState,
  type LegalAction,
  type ServerId,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { definitionFor, mustInstance } from "../state/card-server-lookup";
import {
  bindRunnerPrivateLookOrigin,
  validateRunnerPrivateLookOrigin,
} from "../hidden-zone/private-look-source";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { ActiveRun, RuntimeDeps } from "./runtime-shared";

export function createChoiceHiddenZoneResolvers(
  deps: RuntimeDeps,
): import("./choice-resolver-runtime-port").ChoiceResolverRuntimePort {
  function startRunnerPrivateLookChoice(
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    zone: Extract<ServerId, "rd" | "hq"> | "runner_stack",
    count: number | "all",
    reason: "ability" | "successful_run" | "post_access",
    legalAction?: LegalAction,
    insteadOfAccess?: true,
  ): boolean {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    if (
      zone === "runner_stack" &&
      (count !== 1 || reason !== "ability" || insteadOfAccess)
    )
      throw Error("private_runner_stack_top_context_invalid");
    if (insteadOfAccess) {
      const run = state.run;
      if (
        !legalAction ||
        legalAction.side !== "runner" ||
        !run?.hiddenRunnerResourceAccessStartServerId ||
        run.hiddenRunnerResourceAccessStartWindowClosed ||
        run.breach ||
        run.accessedCardId ||
        reason !== "successful_run"
      )
        throw new Error("PRIVATE_LOOK_ACCESS_REPLACEMENT_WINDOW_INVALID");
      run.phase = "access";
      run.successful = true;
      run.hiddenRunnerResourceAccessStartWindowClosed = true;
      delete run.hiddenRunnerResourceAccessStartServerId;
      legalAction.payload = {
        ...legalAction.payload,
        accessReplacement: "private_look",
        serverId: run.successfulRunServerOverride ?? run.attackedServerId,
      };
    }
    const cardIds = deps.privateLookCardIds(state, zone, count);
    const sourceDefinition = CARD_DEFINITIONS_BY_ID[sourceDefinitionId];
    if (cardIds.length === 0) {
      if ((insteadOfAccess || zone === "runner_stack") && legalAction) {
        legalAction.payload = {
          ...legalAction.payload,
          hiddenZoneBarrier: true,
          hiddenZoneAction: "p3_33_private_look",
          privateLookZone: zone,
          privateLookCount: 0,
          sourceDefinitionId,
          ...(sourceDefinition ? { sourceTitle: sourceDefinition.title } : {}),
        };
        if (insteadOfAccess) deps.finishRun(state, true, legalAction);
      }
      return false;
    }
    state.pendingChoice = {
      choiceId: `p3_33_private_look_${zone}_${state.stateVersion + 1}`,
      side: "runner",
      runnerPrivateLookOrigin: bindRunnerPrivateLookOrigin(
        state,
        sourceCardId,
        sourceDefinitionId,
        insteadOfAccess ? "access_replacement" : reason,
        legalAction,
      ),
      source: bindChoiceSource("p3_33.private_look", {
        reason: insteadOfAccess ? "access_replacement" : reason,
        originId: sourceCardId,
        zone,
        stateVersion: state.stateVersion + 1,
      }),
      ...(insteadOfAccess
        ? {
            sourceCardInstanceId: sourceCardId,
            sourceCardDefinitionId: sourceDefinitionId,
          }
        : {}),
      prompt:
        zone === "runner_stack"
          ? "Oberste Stack-Karte ansehen"
          : zone === "rd"
            ? `R&D ansehen (${cardIds.length})`
            : `HQ ansehen (${cardIds.length})`,
      kind: "select_cards",
      options: [
        ...cardIds.map((cardId) => ({
          id: `card_${cardId}`,
          label: definitionFor(state, cardId).title,
          publicLabel:
            zone === "runner_stack"
              ? "Verdeckte Runner-Karte"
              : "Verdeckte Korp-Karte",
          value: cardId,
          selectable: false,
        })),
        { id: "done", label: "Fertig", publicLabel: "Fertig", value: "done" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "p3_33_private_look",
        privateLookZone: zone,
        privateLookCount: cardIds.length,
        sourceDefinitionId,
        ...(sourceDefinition ? { sourceTitle: sourceDefinition.title } : {}),
      };
    }
    return true;
  }

  function resolveRunnerPrivateLookChoice(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const choice = state.pendingChoice;
    if (!choice || !isChoiceSourceOf(choice.source, "p3_33.private_look"))
      throw new Error("Es ist keine private Look-Choice offen.");
    const { reason, originId, zone } =
      readChoiceBindings(choice.source, "p3_33.private_look") ?? {};
    if (zone === "runner_grip") {
      const currentSource = originId && state.cardInstances[originId];
      if (
        reason !== "corp_operation" ||
        choice.side !== "corp" ||
        legalAction.side !== "corp" ||
        !currentSource ||
        !state.corp.archives.includes(currentSource.instanceId) ||
        choice.sourceCardInstanceId !== currentSource.instanceId ||
        choice.sourceCardDefinitionId !== currentSource.definitionId ||
        choice.options
          .filter((option) => option.selectable === false)
          .some(
            (option) =>
              typeof option.value !== "string" ||
              !state.runner.grip.includes(option.value),
          )
      )
        throw Error("operation_private_grip_look_stale");
    } else if (zone !== "rd" && zone !== "hq" && zone !== "runner_stack")
      throw new Error("Die private Look-Zone ist ungueltig.");
    else validateRunnerPrivateLookOrigin(state, choice, legalAction);
    const origin = choice.runnerPrivateLookOrigin;
    const privateLookCount = choice.options.filter((option) =>
      option.id.startsWith("card_"),
    ).length;
    const knownPrivateLookDefinitionIds = choice.options
      .filter((option) => option.id.startsWith("card_"))
      .map((option) =>
        typeof option.value === "string" && state.cardInstances[option.value]
          ? definitionFor(state, option.value).id
          : undefined,
      )
      .filter((definitionId): definitionId is CardDefinitionId =>
        Boolean(definitionId),
      );
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: zone,
      privateLookCount,
      ...(knownPrivateLookDefinitionIds.length > 0
        ? {
            knownPrivateLookDefinitionIdsCsv:
              knownPrivateLookDefinitionIds.join("|"),
          }
        : {}),
      ...(origin?.kind === "definition"
        ? {
            sourceDefinitionId: origin.sourceDefinitionId,
            privateLookAtTurnStart: true,
          }
        : originId && state.cardInstances[originId]
          ? {
              cardId: originId,
              sourceDefinitionId: definitionFor(state, originId).id,
              sourceTitle: definitionFor(state, originId).title,
            }
          : {}),
    };
    if (
      origin?.kind === "definition" &&
      origin.remainingVirusLookSources?.length
    )
      resumeVirusLooks(
        state,
        origin.remainingVirusLookSources,
        (legalAction.resolvedEffects ??= []),
      );
    if (reason === "access_replacement") {
      const run = state.run;
      if (
        !run?.successful ||
        !run.hiddenRunnerResourceAccessStartWindowClosed ||
        run.breach
      )
        throw new Error("PRIVATE_LOOK_ACCESS_REPLACEMENT_CONTINUATION_INVALID");
      legalAction.payload = {
        ...legalAction.payload,
        accessReplacement: "private_look",
        serverId: run.successfulRunServerOverride ?? run.attackedServerId,
      };
    }
    if (
      reason === "successful_run" ||
      reason === "post_access" ||
      reason === "access_replacement"
    )
      deps.finishRun(state, true, legalAction);
  }

  function startPostAccessInstalledProgramChoice(
    state: GameState,
    run: ActiveRun,
    legalAction?: LegalAction,
  ): boolean {
    const breach = run.breach;
    if (!breach || breach.serverId !== "hq" || !breach.completed) return false;
    if (breach.accessedSummaries.length === 0) return false;
    const sourceCardId = state.runner.rig.programs
      .slice()
      .sort()
      .find((cardId) =>
        cardImplementationForDefinitionId(
          definitionFor(state, cardId).id,
        )?.accessHooks?.some(
          (hook) =>
            hook.kind === "post_access_private_look" &&
            hook.afterAccessServer === "hq" &&
            hook.lookZone === "hq",
        ),
      );
    if (!sourceCardId) return false;
    return startRunnerPrivateLookChoice(
      state,
      sourceCardId,
      definitionFor(state, sourceCardId).id,
      "hq",
      "all",
      "post_access",
      legalAction,
    );
  }

  function v1915InstalledRevealHelperIds(state: GameState): CardDefinitionId[] {
    return [
      ...new Set(
        [...state.runner.rig.programs, ...state.runner.rig.hardware]
          .map((cardId) => definitionFor(state, cardId).id)
          .filter((definitionId) =>
            isInstalledRevealHelper(
              cardImplementationForDefinitionId(definitionId),
            ),
          ),
      ),
    ].sort();
  }

  function isInstalledRevealHelper(
    implementation: ReturnType<typeof cardImplementationForDefinitionId>,
  ): boolean {
    return Boolean(
      implementation?.abilities?.some((ability) =>
        ability.effects.some(
          (effect) =>
            effect.kind === "look_top_stack_show_to_corp_then_install_matching",
        ),
      ) ||
      implementation?.runEncounterInterventions?.some(
        (intervention) =>
          intervention.kind === "approach_ice_expose_then_jack_out_before_rez",
      ),
    );
  }

  function runnerHasInstalledDefinition(
    state: GameState,
    definitionId: CardDefinitionId,
  ): boolean {
    return [
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].some((cardId) => definitionFor(state, cardId).id === definitionId);
  }

  function trashOlderRegionUpgradesInServer(
    state: GameState,
    server: CorpServer,
    keepCardId: CardInstanceId,
    legalAction?: LegalAction,
  ): void {
    const olderRegions = server.root
      .filter((cardId) => cardId !== keepCardId)
      .filter((cardId) => {
        const definition = definitionFor(state, cardId);
        return (
          definition.type === "upgrade" &&
          deps.cardHasSubtype(definition, "region")
        );
      })
      .sort();
    for (const cardId of olderRegions) {
      appendRegionReplacementTrashEffect(
        state,
        server,
        keepCardId,
        cardId,
        legalAction,
      );
      deps.trashCorpInstalledCardToArchives(state, cardId);
    }
  }

  function appendRegionReplacementTrashEffect(
    state: GameState,
    server: CorpServer,
    sourceCardId: CardInstanceId,
    trashedCardId: CardInstanceId,
    legalAction?: LegalAction,
  ): void {
    if (!legalAction) return;
    const sourceDefinition = definitionFor(state, sourceCardId);
    const trashedInstance = mustInstance(state.cardInstances, trashedCardId);
    const trashedDefinition = definitionFor(state, trashedCardId);
    const trashedRegionWasPublic =
      trashedInstance.faceup === true || trashedInstance.rezzed === true;
    const effectIndex = legalAction.resolvedEffects?.length ?? 0;
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `corp.region_replacement.${server.id}.${effectIndex}`,
        kind: "trash_card",
        visibility: "public",
        side: "corp",
        reason: "region_limit",
        serverId: server.id,
        serverLabel: server.label,
        sourceDefinitionId: sourceDefinition.id,
        sourceTitle: sourceDefinition.title,
        ...(trashedRegionWasPublic ? {} : { redactedKind: "installed_card" }),
        ...(trashedRegionWasPublic
          ? {
              cardDefinitionId: trashedDefinition.id,
              cardTitle: trashedDefinition.title,
            }
          : {}),
      },
    ];
  }

  return {
    startRunnerPrivateLookChoice,
    resolveRunnerPrivateLookChoice,
    startPostAccessInstalledProgramChoice,
    v1915InstalledRevealHelperIds,
    runnerHasInstalledDefinition,
    trashOlderRegionUpgradesInServer,
    appendRegionReplacementTrashEffect,
  };
}
