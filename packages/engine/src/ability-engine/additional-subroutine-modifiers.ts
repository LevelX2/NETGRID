/**
 * Builds dynamic subroutines from CardImplementation modifiers.
 *
 * This is a narrow public attribution layer for additional_subroutine effects.
 * It appends supported subroutines to current ICE definitions and leaves break,
 * resolve, and stale dynamic-subroutine revalidation to the run engine.
 */
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  GameState,
  SubroutineDefinition,
  SubroutineProvenance,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpInstalled,
  activeCardImplementationModifiersForScoredCorpAgendas,
  activeCardImplementationModifiersForCorpRoot,
  cardDefinitionForInstance,
  cardInstanceFor,
  cardInstanceMatchesModifierAppliesTo,
  effectiveCardHasNormalizedSubtype,
  isPublicRezzedCorpRootModifier,
  sameServerAsSourceApplies,
  type ActiveCardImplementationModifier,
} from "./card-implementation-modifiers";
import type {
  CardAdditionalSubroutineModifierImplementation,
  CardConditionalSubroutineModifierImplementation,
  CardSubroutineImplementation,
} from "./definition-types";
import { sameSubroutineProvenance } from "./subroutine-provenance";
import { isInstalledCorpIce } from "../mechanics/maintenance-state";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

export type DynamicSubroutineAttribution = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceTitle: string;
  modifierKind: "additional_subroutine";
  runDuration?: true;
  subroutineKind: SubroutineDefinition["type"];
};

export type DynamicSubroutineDefinition = SubroutineDefinition & {
  dynamicSubroutine?: DynamicSubroutineAttribution;
};

function additionalSubroutineModifierAppliesToIce(
  state: GameState,
  modifier: CardAdditionalSubroutineModifierImplementation,
  sourceCardInstanceId: CardInstanceId,
  iceId: CardInstanceId,
  iceDefinition: CardDefinition,
): boolean {
  if (
    modifier.activeWhile !== "rezzed" ||
    modifier.visibility !== "public" ||
    (modifier.sourceZone !== "corp_root" &&
      modifier.sourceZone !== "corp_installed")
  )
    return false;
  if (
    modifier.sourceZone === "corp_root" &&
    !isPublicRezzedCorpRootModifier(modifier)
  )
    return false;
  if (modifier.appliesTo.side !== "corp") return false;
  if (modifier.appliesTo.sourceCardOnly && sourceCardInstanceId !== iceId)
    return false;
  if (
    !cardInstanceMatchesModifierAppliesTo(
      state,
      iceId,
      iceDefinition,
      modifier.appliesTo,
    )
  )
    return false;
  return sameServerAsSourceApplies(
    state,
    sourceCardInstanceId,
    iceId,
    modifier.appliesTo.sameServerAsSource,
  );
}

/**
 * Converts one declarative additional subroutine into a public dynamic
 * SubroutineDefinition. Public ids are stable and redacted; internal ids keep
 * source instance attribution for revalidation.
 */
function subroutineDefinitionForImplementation(
  match: Pick<
    ActiveCardImplementationModifier,
    "sourceCardInstanceId" | "sourceDefinitionId" | "sourceDefinition"
  >,
  subroutine:
    | CardSubroutineImplementation
    | (CardConditionalSubroutineModifierImplementation["subroutine"] &
        Pick<CardConditionalSubroutineModifierImplementation, "visibility">),
  index: number,
  repeatIndex?: number,
): DynamicSubroutineDefinition {
  if (subroutine.visibility !== "public")
    throw new Error("Unsupported additional subroutine visibility.");
  const provenance: SubroutineProvenance =
    repeatIndex === undefined
      ? ["a", match.sourceDefinitionId, match.sourceCardInstanceId, index]
      : [
          "a",
          match.sourceDefinitionId,
          match.sourceCardInstanceId,
          index,
          repeatIndex,
        ];
  const dynamicSubroutine: DynamicSubroutineAttribution = {
    sourceCardInstanceId: match.sourceCardInstanceId,
    sourceDefinitionId: match.sourceDefinitionId,
    sourceTitle: match.sourceDefinition.title,
    modifierKind: "additional_subroutine",
    subroutineKind: subroutine.kind,
  };
  if (subroutine.kind === "end_the_run") {
    return {
      id: `a${index.toString(36)}`,
      provenance,
      type: "end_the_run",
      dynamicSubroutine,
    };
  }
  if (subroutine.kind === "end_the_run_unless_runner_pays") {
    return {
      id: `a${index.toString(36)}`,
      provenance,
      type: "end_the_run_unless_runner_pays",
      amount: subroutine.amount,
      dynamicSubroutine,
    };
  }
  throw new Error(
    `Unsupported additional subroutine: ${JSON.stringify(subroutine)}`,
  );
}

function rezzedInstalledIceRepeatCount(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
  modifier: CardAdditionalSubroutineModifierImplementation,
): number {
  const repeat = modifier.repeat;
  if (!repeat) return 1;
  if (repeat.kind !== "for_each_rezzed_installed_ice")
    throw new Error("Unsupported additional subroutine repeat kind.");
  if (
    repeat.scope !== "outside_source_same_server" ||
    repeat.subtypeMatch !== "effective_current_subtypes" ||
    !repeat.excludeSource
  )
    throw new Error("Unsupported additional subroutine repeat contract.");
  const source = state.cardInstances[sourceCardInstanceId];
  if (
    !source ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverIce"
  )
    throw new Error(
      "Additional subroutine repeat source is not installed ICE.",
    );
  const sourceZone = source.zone;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === sourceZone.serverId,
  );
  if (!server)
    throw new Error("Additional subroutine repeat source server is missing.");
  const sourceIndex = server.ice.indexOf(sourceCardInstanceId);
  if (sourceIndex < 0)
    throw new Error(
      "Additional subroutine repeat source is absent from its server.",
    );
  return server.ice.slice(sourceIndex + 1).reduce((count, cardId) => {
    if (cardId === sourceCardInstanceId) return count;
    const instance = state.cardInstances[cardId];
    if (!instance?.rezzed) return count;
    const definition = cardDefinitionForInstance(state, cardId);
    return repeat.subtypeAnyOf.some((subtype) =>
      effectiveCardHasNormalizedSubtype(state, cardId, subtype, definition),
    )
      ? count + 1
      : count;
  }, 0);
}

function activeAdditionalSubroutineModifiers(
  state: GameState,
): ActiveCardImplementationModifier<CardAdditionalSubroutineModifierImplementation>[] {
  return [
    ...activeCardImplementationModifiersForCorpRoot(
      state,
      "additional_subroutine",
    ).filter((match) => match.modifier.sourceZone === "corp_root"),
    ...activeCardImplementationModifiersForCorpInstalled(
      state,
      "additional_subroutine",
    ).filter((match) => match.modifier.sourceZone === "corp_installed"),
  ];
}

/**
 * Returns active additional subroutines for a rezzed ICE in append order.
 *
 * This helper is not a general subroutine DSL; unsupported subroutine kinds fail
 * loudly until the engine has an explicit implementation.
 */
export function additionalSubroutinesForIce(
  state: GameState,
  iceId: CardInstanceId,
): SubroutineDefinition[] {
  const iceInstance = cardInstanceFor(state, iceId);
  if (!iceInstance.rezzed) return [];
  const iceDefinition = cardDefinitionForInstance(state, iceId);
  if (iceDefinition.type !== "ice") return [];
  const subroutines: SubroutineDefinition[] = [];
  for (const match of activeAdditionalSubroutineModifiers(state)) {
    const { modifier } = match;
    if (modifier.append !== "after_existing")
      throw new Error("Unsupported additional subroutine append position.");
    if (
      !additionalSubroutineModifierAppliesToIce(
        state,
        modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
      )
    )
      continue;
    const repeatCount = rezzedInstalledIceRepeatCount(
      state,
      match.sourceCardInstanceId,
      modifier,
    );
    for (let repeatIndex = 0; repeatIndex < repeatCount; repeatIndex += 1) {
      subroutines.push(
        subroutineDefinitionForImplementation(
          match,
          modifier.subroutine,
          subroutines.length,
          modifier.repeat ? repeatIndex : undefined,
        ),
      );
    }
  }
  return subroutines;
}

export function currentEncounterAdditionalSubroutinesForIce(
  state: GameState,
  iceId: CardInstanceId,
  position:
    | "before_existing"
    | "after_existing"
    | "after_all_other" = "after_existing",
): SubroutineDefinition[] {
  const run = state.run;
  if (!run || run.encounteredIceId !== iceId) return [];
  const records = run.encounterAdditionalSubroutines ?? [];
  const subroutines: SubroutineDefinition[] = [];
  records.forEach((record, index) => {
    if (record.originalSubroutineProvenance) return;
    if ((record.position ?? "after_existing") !== position) return;
    if ((record.targetIceId ?? record.sourceCardInstanceId) !== iceId) return;
    const dynamicSubroutine: DynamicSubroutineAttribution = {
      sourceCardInstanceId: record.sourceCardInstanceId,
      sourceDefinitionId: record.sourceDefinitionId,
      sourceTitle: record.sourceTitle,
      modifierKind: "additional_subroutine",
      subroutineKind: record.subroutineKind,
    };
    if (record.subroutineKind === "trash_installed_program") {
      const subroutine: DynamicSubroutineDefinition = {
        id: `e${index.toString(36)}`,
        provenance: [
          "e",
          record.sourceDefinitionId,
          record.sourceCardInstanceId,
          index,
        ],
        type: "trash_installed_program",
        ...(record.programTarget
          ? { programTarget: record.programTarget }
          : {}),
        dynamicSubroutine,
      };
      subroutines.push(subroutine);
      return;
    }
    if (record.subroutineKind === "end_the_run") {
      const subroutine: DynamicSubroutineDefinition = {
        id: `e${index.toString(36)}`,
        provenance: [
          "e",
          record.sourceDefinitionId,
          record.sourceCardInstanceId,
          index,
        ],
        type: "end_the_run",
        dynamicSubroutine,
      };
      subroutines.push(subroutine);
      return;
    }
    if (record.subroutineKind === "end_the_run_unless_runner_pays") {
      const amount = Math.max(0, Math.floor(record.amount ?? 0));
      if (amount <= 0) return;
      const subroutine: DynamicSubroutineDefinition = {
        id: `e${index.toString(36)}`,
        provenance: [
          "e",
          record.sourceDefinitionId,
          record.sourceCardInstanceId,
          index,
        ],
        type: "end_the_run_unless_runner_pays",
        amount,
        dynamicSubroutine,
      };
      subroutines.push(subroutine);
    }
  });
  return subroutines;
}

export function copiedRunSubroutinesForIceAfterOriginal(
  state: GameState,
  iceId: CardInstanceId,
  originalSubroutineProvenance: SubroutineProvenance,
): SubroutineDefinition[] {
  const run = state.run;
  if (!run) return [];
  const records = run.encounterAdditionalSubroutines ?? [];
  return records
    .map((record, index) => ({ record, index }))
    .filter(
      ({ record }) =>
        record.targetIceId === iceId &&
        sameSubroutineProvenance(
          record.originalSubroutineProvenance,
          originalSubroutineProvenance,
        ),
    )
    .map(({ record, index }) => {
      if (!record.copiedSubroutine)
        throw new Error("runtime_copied_subroutine_snapshot_missing");
      const dynamicSubroutine: DynamicSubroutineAttribution = {
        sourceCardInstanceId: record.sourceCardInstanceId,
        sourceDefinitionId: record.sourceDefinitionId,
        sourceTitle: record.sourceTitle,
        modifierKind: "additional_subroutine",
        subroutineKind: record.subroutineKind,
      };
      return {
        ...structuredClone(record.copiedSubroutine),
        id: `c${index.toString(36)}`,
        provenance: [
          "c",
          record.sourceDefinitionId,
          record.sourceCardInstanceId,
          index,
        ],
        dynamicSubroutine,
      };
    });
}

/**
 * Reads CardImplementation attribution from a dynamic subroutine definition.
 */
export function dynamicSubroutineAttributionFor(
  subroutine: SubroutineDefinition | undefined,
): DynamicSubroutineAttribution | undefined {
  return (subroutine as DynamicSubroutineDefinition | undefined)
    ?.dynamicSubroutine;
}

/** Current conditions for continuous, scored-agenda subroutine modifiers. */
export function scoredConditionalSubroutineSources(
  state: GameState,
  iceId: CardInstanceId,
) {
  const ice = state.cardInstances[iceId];
  if (
    !ice?.rezzed ||
    ice.maintenance ||
    ice.controller !== "corp" ||
    !isInstalledCorpIce(state, iceId)
  )
    return [];
  return activeCardImplementationModifiersForScoredCorpAgendas(
    state,
    "conditional_subroutine",
  ).filter(({ sourceCardInstanceId, modifier }) => {
    const source = state.cardInstances[sourceCardInstanceId];
    return (
      source?.controller === "corp" &&
      source.zone.side === "corp" &&
      source.zone.zone === "scoreArea" &&
      (ice.counters?.[modifier.counterType] ?? 0) >= modifier.minimumCounters
    );
  });
}

/** The same current bonus belongs to the ICE both inside and outside encounters. */
export function scoredConditionalSubroutinesForIce(
  state: GameState,
  iceId: CardInstanceId,
): SubroutineDefinition[] {
  return scoredConditionalSubroutineSources(state, iceId).map((match) => {
    const index = cardImplementationForDefinitionId(
      match.sourceDefinitionId,
    )?.modifiers?.indexOf(match.modifier);
    if (index === undefined || index < 0)
      throw Error("conditional_subroutine_source_binding_invalid");
    return subroutineDefinitionForImplementation(
      match,
      { ...match.modifier.subroutine, visibility: match.modifier.visibility },
      index,
    );
  });
}
