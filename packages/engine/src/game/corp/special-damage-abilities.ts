import { suspendDamageCaller } from "../../mechanics/suspend-damage-caller";
import { damageResolutionId } from "../damage/damage-event-resolution";
import type { RandomPurpose } from "@netgrid/shared";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  DamageType,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  Side,
} from "@netgrid/shared";
import type { CardUniqueDirectLongtailImplementation } from "../../ability-engine/definition-types";
import { DIE_FACES } from "../state/die";

function tagDamageHitFaces(tags: number): number {
  return Math.min(tags, DIE_FACES);
}

type SpecialDamagePayload = Record<string, string | number | boolean>;

type AgendaPointSpendResult = {
  paidPoints: number;
  bonusPointsSpent: number;
  spentAgendaIds: CardInstanceId[];
  spentAgendaDefinitionIds: CardDefinitionId[];
};

export type CorpSpecialDamageAbilityHost = {
  state: GameState;
  legalAction?: LegalAction;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    uniqueDirectLongtailImplementationForCard: (
      cardId: CardInstanceId,
    ) => CardUniqueDirectLongtailImplementation | undefined;
    uniqueDirectLongtailImplementationForDefinition: (
      definitionId: CardDefinitionId,
    ) => CardUniqueDirectLongtailImplementation | undefined;
    rezzedCorpRootCardIds: () => CardInstanceId[];
  };
  actions: {
    buildLegalAction: (
      side: Side,
      type: LegalAction["type"],
      label: string,
      source: CardInstanceId,
      costs: LegalAction["costs"],
      payload: LegalAction["payload"],
    ) => LegalAction;
  };
  agendaPoints: {
    total: () => number;
    scoredForfeitTargets: () => CardInstanceId[];
    pointsForScoredCard: (cardId: CardInstanceId) => number;
    forfeitCorpAgendaForPointCost: (cardId: CardInstanceId) => void;
    spendPointCost: (requiredPoints: number) => AgendaPointSpendResult;
  };
  damage: {
    resolveDamageOperation: (
      damageType: DamageType,
      amount: number,
      sourceDefinitionId: CardDefinitionId,
    ) => void;
  };
  rng: {
    rollDie: (purpose: RandomPurpose) => number;
    randomCounter: () => number;
  };
  trash: {
    trashCorpInstalledCardToArchives: (cardId: CardInstanceId) => void;
  };
};

export type CorpSpecialDamageAbilityLegalActionResult = {
  handled: boolean;
  actions: LegalAction[];
  sourceCardId?: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
};

export type CorpSpecialDamageAbilityExecutionResult = {
  handled: boolean;
  stateChanged?: boolean;
  sourceCardId?: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
  damageType?: DamageType;
  damageAmount?: number;
  dieRoll?: number;
  sourceTrashed?: boolean;
  resolvedPayload?: SpecialDamagePayload;
  resolvedEffects?: ResolvedGameEffect[];
};

type SchlaghundActionOutcome = {
  dieRoll: number;
  damageAmount: number;
  sourceTrashed: boolean;
};

export function buildCorpSpecialDamageAbilityActionsForCard(
  host: CorpSpecialDamageAbilityHost,
  sourceCardId: CardInstanceId,
): CorpSpecialDamageAbilityLegalActionResult {
  const definition = host.cards.definitionFor(sourceCardId);
  const implementation =
    host.cards.uniqueDirectLongtailImplementationForCard(sourceCardId);
  if (implementation?.kind === "tagged_meat_damage") {
    if (
      host.state.runner.tags < implementation.requiredRunnerTags ||
      host.agendaPoints.total() < implementation.agendaPointCost
    )
      return {
        handled: true,
        actions: [],
        sourceCardId,
        sourceDefinitionId: definition.id,
      };
    return {
      handled: true,
      actions: [
        host.actions.buildLegalAction(
          "corp",
          "gain_credit",
          `${definition.title}: ${implementation.damageAmount} Meat Damage`,
          sourceCardId,
          [{ clicks: 1 }],
          {
            cardId: sourceCardId,
            v1920AssetAbility: "tagged_meat_damage",
            agendaPointCost: implementation.agendaPointCost,
            gainCreditsAmount: 0,
            damageType: implementation.damageType,
            damageAmount: implementation.damageAmount,
            damageRecipient: "runner",
          },
        ),
      ],
      sourceCardId,
      sourceDefinitionId: definition.id,
    };
  }
  if (implementation?.kind === "tag_threshold_meat_damage_asset") {
    return {
      handled: true,
      actions: [
        host.actions.buildLegalAction(
          "corp",
          "gain_credit",
          `${definition.title}: Wuerfel gegen Tags werfen`,
          sourceCardId,
          [{ clicks: 1 }],
          {
            cardId: sourceCardId,
            v1921AssetAbility: "schlaghund_tag_damage",
            gainCreditsAmount: 0,
            damageType: implementation.damageType,
            damageRecipient: "runner",
            tagDamageDieFaces: DIE_FACES,
            tagDamageHitFaces: tagDamageHitFaces(host.state.runner.tags),
            potentialDamageAmount: implementation.damageAmount,
            randomTagThresholdDamage: true,
          },
        ),
      ],
      sourceCardId,
      sourceDefinitionId: definition.id,
    };
  }
  return { handled: false, actions: [] };
}

export function handleCorpSpecialDamageAbilityAction(
  host: CorpSpecialDamageAbilityHost,
): CorpSpecialDamageAbilityExecutionResult {
  const legalAction = host.legalAction;
  if (!legalAction || legalAction.type !== "gain_credit")
    return { handled: false };
  if (legalAction.payload?.v1920AssetAbility === "tagged_meat_damage") {
    const sourceCardId = String(
      legalAction.payload?.cardId ?? "",
    ) as CardInstanceId;
    handleTaggedMeatDamageAction(host, sourceCardId);
    return {
      handled: true,
      stateChanged: true,
      sourceCardId,
      sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
      damageType: "meat",
      damageAmount: Number(legalAction.payload?.damageAmount ?? 15),
      resolvedPayload: legalAction.payload as SpecialDamagePayload,
      ...(legalAction.resolvedEffects
        ? { resolvedEffects: legalAction.resolvedEffects }
        : {}),
    };
  }
  if (legalAction.payload?.v1921AssetAbility === "deterministic_die_probe") {
    throw new Error("Schlaghund nutzt keine Wuerfelprobe mehr.");
  }
  if (legalAction.payload?.v1921AssetAbility === "schlaghund_tag_damage") {
    const sourceCardId = String(
      legalAction.payload?.cardId ?? "",
    ) as CardInstanceId;
    const outcome = handleSchlaghundAction(host, sourceCardId);
    return {
      handled: true,
      stateChanged: true,
      sourceCardId,
      sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
      damageType: "meat",
      damageAmount: outcome.damageAmount,
      dieRoll: outcome.dieRoll,
      sourceTrashed: outcome.sourceTrashed,
      resolvedPayload: legalAction.payload as SpecialDamagePayload,
      ...(legalAction.resolvedEffects
        ? { resolvedEffects: legalAction.resolvedEffects }
        : {}),
    };
  }
  return { handled: false };
}

function handleTaggedMeatDamageAction(
  host: CorpSpecialDamageAbilityHost,
  sourceCardId: CardInstanceId,
): void {
  const legalAction = requireLegalAction(host);
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf diese Tagged-Damage-Faehigkeit nutzen.");
  if (!host.cards.rezzedCorpRootCardIds().includes(sourceCardId))
    throw new Error(
      "Die Tagged-Damage-Faehigkeit ist nicht rezzed installiert.",
    );
  const definition = host.cards.definitionFor(sourceCardId);
  const implementation =
    host.cards.uniqueDirectLongtailImplementationForDefinition(definition.id);
  if (implementation?.kind !== "tagged_meat_damage")
    throw new Error("Die Tagged-Damage-Faehigkeit passt nicht zur Karte.");
  if (host.state.runner.tags < implementation.requiredRunnerTags)
    throw new Error("Die Tagged-Damage-Faehigkeit verlangt mehr Runner-Tags.");
  const costResult = host.agendaPoints.spendPointCost(
    implementation.agendaPointCost,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    v1920AssetAbility: "tagged_meat_damage",
    sourceDefinitionId: definition.id,
    sourceCardId,
    runnerTagsBefore: host.state.runner.tags,
    agendaPointCost: implementation.agendaPointCost,
    agendaPointCostPaid: costResult.paidPoints,
    ...(costResult.bonusPointsSpent > 0
      ? { corpBonusAgendaPointsSpent: costResult.bonusPointsSpent }
      : {}),
    ...(costResult.spentAgendaDefinitionIds.length > 0
      ? {
          spentAgendaDefinitionIds:
            costResult.spentAgendaDefinitionIds.join(","),
        }
      : {}),
  };
  host.damage.resolveDamageOperation(
    implementation.damageType,
    implementation.damageAmount,
    definition.id,
  );
}

function handleSchlaghundAction(
  host: CorpSpecialDamageAbilityHost,
  sourceCardId: CardInstanceId,
): SchlaghundActionOutcome {
  const legalAction = requireLegalAction(host);
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf V1.9.21-Asset-Zufall nutzen.");
  if (!host.cards.rezzedCorpRootCardIds().includes(sourceCardId))
    throw new Error(
      "Die V1.9.21-Asset-Zufallsfaehigkeit ist nicht rezzed installiert.",
    );
  const definition = host.cards.definitionFor(sourceCardId);
  const implementation =
    host.cards.uniqueDirectLongtailImplementationForDefinition(definition.id);
  if (implementation?.kind !== "tag_threshold_meat_damage_asset")
    throw new Error(
      "Die V1.9.21-Asset-Zufallsfaehigkeit passt nicht zur Karte.",
    );
  const randomPurpose: RandomPurpose = [13, definition.id];
  const dieRoll = host.rng.rollDie(randomPurpose);
  const runnerTags = host.state.runner.tags;
  const tagThresholdMet = tagDamageHitFaces(runnerTags) >= dieRoll;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    randomPurpose: randomPurpose[0],
    v1921DieRoll: dieRoll,
    runnerTags,
    tagThresholdMet,
    randomCounterAfter: host.rng.randomCounter(),
  };
  if (!tagThresholdMet)
    return { dieRoll, damageAmount: 0, sourceTrashed: false };
  host.damage.resolveDamageOperation(
    implementation.damageType,
    implementation.damageAmount,
    definition.id,
  );
  if (host.state.pendingChoice) {
    suspendDamageCaller(host.state, {
      kind: "trash_damage_source",
      origin: {
        source: legalAction.source,
        expiresAtStateVersion: legalAction.expiresAtStateVersion,
      },
      sourceCardId,
      sourceDefinitionId: definition.id,
      damageId: damageResolutionId(host.state, definition.id),
    });
  } else if (!host.state.winner) {
    host.trash.trashCorpInstalledCardToArchives(sourceCardId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      selfTrashed: true,
    };
  }
  return {
    dieRoll,
    damageAmount: implementation.damageAmount,
    sourceTrashed: legalAction.payload?.selfTrashed === true,
  };
}

function requireLegalAction(host: CorpSpecialDamageAbilityHost): LegalAction {
  if (!host.legalAction) throw new Error("LegalAction fehlt.");
  return host.legalAction;
}
