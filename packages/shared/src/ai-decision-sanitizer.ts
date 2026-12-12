import {
  type AiDecisionDebug,
  AI_DECISION_DEBUG_SCHEMA_VERSION,
  type AiDecisionRankedAlternative,
  type AiDecisionActionAlternative,
  type AiDecisionActionEconomyDetail,
  type AiDecisionScoreComponent,
  type AiDecisionDetailSection,
  type AiDecisionChainDebug,
  AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION,
} from "./ai-decision-debug";
import {
  sanitizeAiDecisionDebugString,
  sanitizeAiDecisionDebugStringArray,
  sanitizeAiDecisionDebugJson,
} from "./ai-debug-fields";
import { sanitizeAiPlanFirstDecisionDebug } from "./ai-plan-first-validation";

const AI_DECISION_DEBUG_DETAIL_SECTION_ITEM_LIMIT = 256;

export function sanitizeAiDecisionDebug(
  debug: unknown,
): AiDecisionDebug | undefined {
  if (!debug || typeof debug !== "object" || Array.isArray(debug))
    return undefined;
  const source = debug as Record<string, unknown>;
  const aiLevel =
    typeof source.aiLevel === "number" && Number.isFinite(source.aiLevel)
      ? source.aiLevel
      : 0;
  const result: AiDecisionDebug = {
    schemaVersion: AI_DECISION_DEBUG_SCHEMA_VERSION,
    aiLevel,
  };
  const stringFields = [
    "summary",
    "planId",
    "planKind",
    "selectedActionType",
    "seed",
    "profileId",
    "memoryVersion",
  ] as const;
  for (const field of stringFields) {
    const value = sanitizeAiDecisionDebugString(source[field]);
    if (value !== undefined) result[field] = value;
  }
  const numberFields = ["score", "confidence", "timeBudgetMs"] as const;
  for (const field of numberFields) {
    const value = source[field];
    if (typeof value === "number" && Number.isFinite(value))
      result[field] = value;
  }
  const booleanFields = ["fallbackUsed", "timeoutUsed"] as const;
  for (const field of booleanFields) {
    const value = source[field];
    if (typeof value === "boolean") result[field] = value;
  }
  const stringArrayFields = [
    "visibleReasons",
    "whyNot",
    "longTermPlan",
    "warnings",
    "uncertainty",
    "evidence",
    "facts",
    "hypotheses",
    "invalidations",
    "beliefUncertainty",
  ] as const;
  for (const field of stringArrayFields) {
    const value = sanitizeAiDecisionDebugStringArray(source[field]);
    if (value) result[field] = value;
  }
  const rankedAlternatives = sanitizeAiDecisionRankedAlternatives(
    source.rankedAlternatives,
  );
  if (rankedAlternatives) result.rankedAlternatives = rankedAlternatives;
  const actionAlternatives = sanitizeAiDecisionActionAlternatives(
    source.actionAlternatives,
  );
  if (actionAlternatives) result.actionAlternatives = actionAlternatives;
  const scoreBreakdown = sanitizeAiDecisionScoreComponents(
    source.scoreBreakdown,
  );
  if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
  const detailSections = sanitizeAiDecisionDetailSections(
    source.detailSections,
  );
  if (detailSections) result.detailSections = detailSections;
  const planFirstDecision = sanitizeAiPlanFirstDecisionDebug(
    source.planFirstDecision,
  );
  if (planFirstDecision) result.planFirstDecision = planFirstDecision;
  const decisionChain = sanitizeAiDecisionChainDebug(source.decisionChain);
  if (decisionChain) result.decisionChain = decisionChain;
  const opponentModel = sanitizeAiDecisionDebugJson(source.opponentModel);
  if (
    opponentModel &&
    typeof opponentModel === "object" &&
    !Array.isArray(opponentModel)
  )
    result.opponentModel = opponentModel as Record<string, unknown>;
  return result;
}

function sanitizeAiDecisionRankedAlternatives(
  value: unknown,
): AiDecisionRankedAlternative[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const alternatives = value
    .slice(0, 24)
    .map((entry): AiDecisionRankedAlternative | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const rank =
        typeof source.rank === "number" && Number.isFinite(source.rank)
          ? Math.max(1, Math.round(source.rank))
          : undefined;
      if (rank === undefined) return undefined;
      const result: AiDecisionRankedAlternative = { rank };
      for (const field of [
        "planId",
        "planKind",
        "selectedActionType",
        "summary",
      ] as const) {
        const sanitized = sanitizeAiDecisionDebugString(source[field]);
        if (sanitized !== undefined) result[field] = sanitized;
      }
      for (const field of ["score", "confidence"] as const) {
        const numberValue = source[field];
        if (typeof numberValue === "number" && Number.isFinite(numberValue))
          result[field] = numberValue;
      }
      for (const field of ["visibleReasons", "whyNot", "warnings"] as const) {
        const values = sanitizeAiDecisionDebugStringArray(source[field]);
        if (values) result[field] = values;
      }
      const scoreBreakdown = sanitizeAiDecisionScoreComponents(
        source.scoreBreakdown,
      );
      if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
      return result;
    })
    .filter(
      (entry): entry is AiDecisionRankedAlternative => entry !== undefined,
    );
  return alternatives.length > 0 ? alternatives : undefined;
}

function sanitizeAiDecisionActionAlternatives(
  value: unknown,
): AiDecisionActionAlternative[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const alternatives = value
    .slice(0, 32)
    .map((entry): AiDecisionActionAlternative | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const rank =
        typeof source.rank === "number" && Number.isFinite(source.rank)
          ? Math.max(1, Math.round(source.rank))
          : undefined;
      const actionId = sanitizeAiDecisionDebugString(source.actionId);
      const actionType = sanitizeAiDecisionDebugString(source.actionType);
      const selected = source.selected;
      if (
        rank === undefined ||
        !actionId ||
        !actionType ||
        typeof selected !== "boolean"
      )
        return undefined;
      const result: AiDecisionActionAlternative = {
        rank,
        actionId,
        actionType,
        selected,
      };
      if (typeof source.excluded === "boolean")
        result.excluded = source.excluded;
      for (const field of ["label", "source", "sourceTitle"] as const) {
        const sanitized = sanitizeAiDecisionDebugString(source[field]);
        if (sanitized !== undefined) result[field] = sanitized;
      }
      for (const field of ["score", "priority"] as const) {
        const numberValue = source[field];
        if (typeof numberValue === "number" && Number.isFinite(numberValue))
          result[field] = numberValue;
      }
      const scoreBreakdown = sanitizeAiDecisionScoreComponents(
        source.scoreBreakdown,
      );
      if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
      const whyChosen = sanitizeAiDecisionDebugStringArray(source.whyChosen);
      if (whyChosen) result.whyChosen = whyChosen;
      const whyNot = sanitizeAiDecisionDebugStringArray(source.whyNot);
      if (whyNot) result.whyNot = whyNot;
      const economy = sanitizeAiDecisionActionEconomy(source.economy);
      if (economy) result.economy = economy;
      return result;
    })
    .filter(
      (entry): entry is AiDecisionActionAlternative => entry !== undefined,
    );
  return alternatives.length > 0 ? alternatives : undefined;
}

function sanitizeAiDecisionActionEconomy(
  value: unknown,
): AiDecisionActionEconomyDetail | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const source = value as Record<string, unknown>;
  const economyKind = sanitizeAiDecisionDebugString(source.economyKind);
  if (!economyKind) return undefined;
  const result: AiDecisionActionEconomyDetail = { economyKind };
  const ability = sanitizeAiDecisionDebugString(source.ability);
  if (ability !== undefined) result.ability = ability;
  const economyNeed = sanitizeAiDecisionDebugString(source.economyNeed);
  if (economyNeed !== undefined) result.economyNeed = economyNeed;
  for (const field of [
    "immediateGain",
    "netCredits",
    "storedCredits",
    "futurePoolAfter",
  ] as const) {
    const numberValue = source[field];
    if (typeof numberValue === "number" && Number.isFinite(numberValue))
      result[field] = numberValue;
  }
  return result;
}

function sanitizeAiDecisionScoreComponents(
  value: unknown,
): AiDecisionScoreComponent[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const components = value
    .slice(0, 16)
    .map((entry): AiDecisionScoreComponent | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const key = sanitizeAiDecisionDebugString(source.key);
      const label = sanitizeAiDecisionDebugString(source.label);
      const componentValue = source.value;
      if (
        !key ||
        !label ||
        typeof componentValue !== "number" ||
        !Number.isFinite(componentValue)
      )
        return undefined;
      const result: AiDecisionScoreComponent = {
        key,
        label,
        value: componentValue,
      };
      const weight = source.weight;
      if (typeof weight === "number" && Number.isFinite(weight))
        result.weight = weight;
      const reason = sanitizeAiDecisionDebugString(source.reason);
      if (reason !== undefined) result.reason = reason;
      return result;
    })
    .filter((entry): entry is AiDecisionScoreComponent => entry !== undefined);
  return components.length > 0 ? components : undefined;
}

function sanitizeAiDecisionDetailSections(
  value: unknown,
): AiDecisionDetailSection[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const sections = value
    .slice(0, 16)
    .map((entry): AiDecisionDetailSection | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const id = sanitizeAiDecisionDebugString(source.id);
      const title = sanitizeAiDecisionDebugString(source.title);
      const items = sanitizeAiDecisionDebugStringArray(
        source.items,
        AI_DECISION_DEBUG_DETAIL_SECTION_ITEM_LIMIT,
      );
      if (!id || !title || !items) return undefined;
      return { id, title, items };
    })
    .filter((entry): entry is AiDecisionDetailSection => entry !== undefined);
  return sections.length > 0 ? sections : undefined;
}

function sanitizeAiDecisionChainDebug(
  value: unknown,
): AiDecisionChainDebug | undefined {
  const sanitized = sanitizeAiDecisionDebugJson(value);
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return undefined;
  }
  const candidate = sanitized as Record<string, unknown>;
  if (
    candidate.schemaVersion !== AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION ||
    typeof candidate.legalActionCount !== "number" ||
    !Array.isArray(candidate.legalActionIds) ||
    !Array.isArray(candidate.exclusions) ||
    !Array.isArray(candidate.priorityCandidates) ||
    !candidate.initialSelection ||
    typeof candidate.initialSelection !== "object" ||
    !Array.isArray(candidate.adjustments) ||
    !candidate.finalSelection ||
    typeof candidate.finalSelection !== "object"
  ) {
    return undefined;
  }
  return sanitized as AiDecisionChainDebug;
}
