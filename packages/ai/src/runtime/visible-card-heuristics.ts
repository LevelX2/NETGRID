import { allVisibleServerCards } from "./visible-server-cards";
import type { AiPlayerView, VisibleCard } from "@netgrid/shared";

import { rolesMatch } from "../role-match";

export type VisibleCardHeuristicDefinition = {
  title?: string;
  subtypes?: readonly string[];
  rulesText?: string;
  mechanics?: readonly string[];
  installCost?: number;
  cost?: number;
  rezCost?: number;
};

export type VisibleCardRuntimeDefinition = {
  text?: string;
  type?: string;
  numeric?: {
    advancementRequirement?: number | null;
    rezCost?: number | null;
  };
};

export type VisibleCardDemoDefinition = {
  rulesText?: string;
  type?: string;
  advancementRequirement?: number;
  rezCost?: number;
};

export function visibleCardPlayOrInstallCost(
  card: VisibleCard,
  definition: VisibleCardHeuristicDefinition | undefined,
): number {
  if (card.type === "event" || card.type === "operation") {
    const playCost = card.playCost;
    if (playCost === undefined) {
      throw new Error(
        "Invalid visible play-cost projection for a known event or operation.",
      );
    }
    if (playCost.kind === "fixed") {
      if (Number.isInteger(playCost.credits) && playCost.credits >= 0) {
        return playCost.credits;
      }
      throw new Error(
        "Invalid visible play-cost projection for a known event or operation.",
      );
    }
    if (
      playCost.kind === "variable_x" &&
      Number.isInteger(playCost.minimumX) &&
      playCost.minimumX >= 0 &&
      Number.isInteger(playCost.creditsPerX) &&
      playCost.creditsPerX >= 1 &&
      playCost.maximumX?.kind === "context"
    ) {
      return playCost.minimumX * playCost.creditsPerX;
    }
    throw new Error(
      "Invalid visible play-cost projection for a known event or operation.",
    );
  }
  const direct = card.installCost ?? card.cost ?? card.rezCost;
  if (typeof direct === "number" && Number.isFinite(direct)) {
    return Math.max(0, direct);
  }
  return Math.max(
    0,
    definition?.installCost ?? definition?.cost ?? definition?.rezCost ?? 0,
  );
}

export function visibleCardText(
  card: VisibleCard,
  definition: VisibleCardHeuristicDefinition | undefined,
): string {
  return [
    card.title,
    card.definitionId,
    ...(card.subtypes ?? []),
    card.rulesText,
    definition?.title,
    ...(definition?.subtypes ?? []),
    definition?.rulesText,
    ...(definition?.mechanics ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

export function normalizedRulesTextForDefinition(
  runtime: VisibleCardRuntimeDefinition | undefined,
  demo: VisibleCardDemoDefinition | undefined,
): string {
  const runtimeText = runtime?.text ?? "";
  const demoText = typeof demo?.rulesText === "string" ? demo.rulesText : "";
  return `${runtimeText} ${demoText}`.toLowerCase().replace(/\s+/g, " ").trim();
}

export function visibleCardType(
  card: VisibleCard,
  runtime: VisibleCardRuntimeDefinition | undefined,
  demo: VisibleCardDemoDefinition | undefined,
): string | undefined {
  return card.type ?? runtime?.type ?? demo?.type;
}

export function visibleCardAdvancementRequirement(
  card: VisibleCard,
  runtime: VisibleCardRuntimeDefinition | undefined,
  demo: VisibleCardDemoDefinition | undefined,
): number | undefined {
  return (
    card.advancementRequirement ??
    runtime?.numeric?.advancementRequirement ??
    demo?.advancementRequirement
  );
}

export function runnerCardLooksLikeCreditPayout(
  card: VisibleCard,
  definition: VisibleCardHeuristicDefinition | undefined,
): boolean {
  const mechanics = definition?.mechanics ?? [];
  if (rolesMatch(mechanics, ["gain_credits"])) {
    return true;
  }
  return visibleTextIncludesGainCredits(visibleCardText(card, definition));
}

function visibleTextIncludesGainCredits(text: string): boolean {
  const tokens = visibleTextTokens(text);
  return tokens.some(
    (token, index) =>
      token === "gain" &&
      tokenIsDigits(tokens[index + 1]) &&
      tokens[index + 2] === "credits",
  );
}

function visibleTextTokens(text: string): string[] {
  return text
    .toLocaleLowerCase("en-US")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

function tokenIsDigits(token: string | undefined): boolean {
  return (
    token !== undefined &&
    token.length > 0 &&
    [...token].every((character) => character >= "0" && character <= "9")
  );
}

export function runnerBadPublicityOrTraceTechCard(
  card: VisibleCard | undefined,
  roles: readonly string[] = [],
  definition: VisibleCardHeuristicDefinition | undefined,
): boolean {
  const tokens = card
    ? visibleTextTokens(visibleCardText(card, definition))
    : [];
  return (
    rolesMatch(roles, ["bad_publicity", "trace", "bad-publicity"]) ||
    visibleTokensIncludePhrase(tokens, ["bad", "publicity"]) ||
    visibleTokensIncludeAny(tokens, ["trace"])
  );
}

function visibleTokensIncludeAny(
  tokens: readonly string[],
  needles: readonly string[],
): boolean {
  const tokenSet = new Set(tokens);
  return needles.some((needle) => tokenSet.has(needle));
}

function visibleTokensIncludePhrase(
  tokens: readonly string[],
  phrase: readonly string[],
): boolean {
  return tokens.some((_, index) =>
    phrase.every((word, offset) => tokens[index + offset] === word),
  );
}

export function visibleCounterValue(card: VisibleCard | undefined): number {
  if (!card) return 0;
  const counters = Object.values(card.counters ?? {}).reduce(
    (sum, value) => sum + (typeof value === "number" ? Math.max(0, value) : 0),
    0,
  );
  return counters + (card.counterDisplays?.length ?? 0);
}

export function visibleInstallCost(card: VisibleCard | undefined): number {
  if (!card) return 0;
  const value = card.installCost ?? card.cost;
  return safeNonNegativeInteger(value);
}

export function visibleMemoryCost(card: VisibleCard | undefined): number {
  return safeNonNegativeInteger(
    card?.installedAsRunnerProgram?.memoryCost ?? card?.memoryCost,
  );
}

export function visibleCardsByInstanceId(
  view: AiPlayerView,
): Map<string, VisibleCard> {
  const cards = [
    view.own.identity,
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    view.opponent.identity,
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...(view.opponent.discardCards ?? []),
    ...view.servers.flatMap(allVisibleServerCards),
  ];
  return new Map(cards.map((card) => [card.instanceId, card]));
}

export function safeNonNegativeInteger(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}
