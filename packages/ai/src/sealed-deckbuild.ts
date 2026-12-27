import {
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";
import {
  agendaPointBounds,
  classicFormatProfile,
  validateEditableDeck,
  type DeckCardEntry,
  type DeckSide,
  type EditableDeck,
} from "@netgrid/decks";
import {
  isApiMatchCardPool,
  keyedRandomFraction,
  matchCardPoolIncludes,
  type ApiMatchCardPool,
} from "@netgrid/shared";
import { RUNTIME_CARDS } from "./ai-hints";
import { catalogAiHintReadModelForCardId } from "./catalog-ai-hint-authority";
import {
  configurableDeckCoverageCandidates,
  deckBreakerCoverage,
  type DeckBreakerType,
} from "./deck-breaker-coverage";
import {
  corpIncomeSignals,
  icePressureSignals,
  scoreAccelerationSignals,
} from "./corp-deck-functions";
import { analyzeFirstBlood } from "./first-blood-facts";
import { corpMechanics, uses } from "./first-blood-mechanics";
import { runnerSupport } from "./first-blood-support";

/** New pre-match owner only. No PlayerView, LegalAction, current game or
 * opponent facts. Live Corp/Runner decision ownership is unchanged. */
export const SEALED_DECKBUILD_REVISION = "sealed-deckbuild-v1" as const;
export type SealedBotDeckbuildInput = Readonly<{
  pool: readonly DeckCardEntry[];
  side: DeckSide;
  matchCardPool: ApiMatchCardPool;
  /** New private build source, derived separately from the private Sealed seed. */
  seed: string;
  sessionId: string;
  participant: 0 | 1;
  buildId: string;
  createdAt?: string;
}>;
export type SealedBotDeckbuildDiagnostics = Readonly<{
  cards: number;
  agendaPoints: number;
  ice: number;
  affordableIce: number;
  cheapEndTheRun: number;
  economy: number;
  earlyEconomy: number;
  drawSupport: number;
  searchSupport: number;
  primaryRigTypes: readonly DeckBreakerType[];
  primaryRigMemory: number;
  primaryRigCapacity: number;
  primaryRigReferenceCredits: number;
  maximumStaticBreakerTypes: number;
  reliableBreakerCopies: number;
  missingPrimaryRigTypes: readonly DeckBreakerType[];
}>;
export type SealedBotDeckbuildResult =
  | {
      ok: true;
      deck: EditableDeck;
      diagnostics: SealedBotDeckbuildDiagnostics;
      revision: typeof SEALED_DECKBUILD_REVISION;
    }
  | {
      ok: false;
      code: "sealed_bot_deck_unavailable";
      reason:
        | "invalid_pool"
        | "insufficient_legal_cards"
        | "insufficient_agendas"
        | "validation_failed";
      revision: typeof SEALED_DECKBUILD_REVISION;
    };

const kinds = ["wall", "code_gate", "sentry"] as const;
const neutralMemory = 4; // existing neutral Runner setup; planning estimate, not a game quote
const runnerEconomySignals = [
  "economy.generic",
  "economy.burst_credit",
  "economy.recurring",
  "economy.finite_pool",
  "economy.action",
];
const corpAdditionalIncomeSignals = [
  "economy.generic",
  "economy.controller_credit_burst",
  "economy.corp_credit_burst",
];
const earlyCorpIncomeSignals = [
  "economy.operation_income",
  "economy.asset_income",
  "economy.turn_start_credit",
  "economy.recurring",
];
type RigOption = { mask: number; referenceCredits: number };
type Candidate = {
  id: number;
  count: number;
  type: string;
  signals: readonly string[];
  agenda: number;
  advance: number | null;
  price: number | null;
  memory: number | null;
  memoryBonus: number;
  economy: boolean;
  earlyEconomy: boolean;
  draw: boolean;
  search: boolean;
  programSearch: boolean;
  ice: boolean;
  cheapIce: boolean;
  etr: boolean;
  rigOptions: readonly RigOption[];
  reliableFixedMask: number;
  reliableConfig: readonly DeckBreakerType[];
  tagSource: boolean;
  tagPayoff: boolean;
  risk: boolean;
};
type Rig = {
  mask: number;
  memory: number;
  capacity: number;
  referenceCredits: number;
  cards: Candidate[];
  memorySupport: Candidate | null;
  quality: number;
};
type Builder = {
  remaining: Map<number, number>;
  picked: Map<number, number>;
  pick: (candidate: Candidate) => void;
  available: (candidate: Candidate) => number;
  total: () => number;
  count: (condition: (candidate: Candidate) => boolean) => number;
  choose: (
    phase: string,
    eligible: readonly Candidate[],
    score: (candidate: Candidate) => number,
  ) => Candidate | undefined;
};

function failure(
  reason: Extract<SealedBotDeckbuildResult, { ok: false }>["reason"],
): SealedBotDeckbuildResult {
  return {
    ok: false,
    code: "sealed_bot_deck_unavailable",
    reason,
    revision: SEALED_DECKBUILD_REVISION,
  };
}
function random(
  input: SealedBotDeckbuildInput,
  phase: string,
  ...parts: (string | number)[]
) {
  return keyedRandomFraction(
    input.seed,
    JSON.stringify([
      SEALED_DECKBUILD_REVISION,
      input.sessionId,
      input.participant,
      input.side,
      input.buildId,
      phase,
      ...parts,
    ]),
  );
}
function maskOf(coverage: string): number {
  return coverage === "universal"
    ? 7
    : 1 << kinds.indexOf(coverage as DeckBreakerType);
}
function bitCount(mask: number): number {
  return kinds.filter((_, i) => Boolean(mask & (1 << i))).length;
}
function has(signals: readonly string[], choices: readonly string[]): boolean {
  return choices.some((signal) => signals.includes(signal));
}
function knownPositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** The normal, unrestricted printed credit-breaker route only. Conditional
 * traps, one-shot sources, mandatory trash and random effects do not become
 * reliable primary access. The cost uses a declared generic reference ICE
 * (strength 4, two subs), not a legal action quote or estimated opponent ICE. */
function reliableRigRoutes(card: PlanningCardView): {
  options: RigOption[];
  fixedMask: number;
  config: DeckBreakerType[];
} {
  const hint = catalogAiHintReadModelForCardId(card.cardDefinitionId)?.hint;
  const profile = hint?.breakerProfile;
  const source = card.engine.characteristics;
  if (
    card.side !== "runner" ||
    card.cardType !== "program" ||
    !profile ||
    !knownPositive(source.numeric.installCost) ||
    !knownPositive(source.numeric.memoryCost) ||
    source.strength.kind !== "fixed" ||
    profile.emergencyCoverage ||
    profile.randomOutcome ||
    has(profile.sideEffects ?? [], [
      "ends_run_after_use",
      "random_failure",
      "program_trash_risk",
      "forgo_actions",
    ]) ||
    has(profile.restrictions ?? [], [
      "not_access_enabling_breaker",
      "not_reachability_coverage",
      "constraint.not_access_enabling_breaker",
      "constraint.not_reachability_coverage",
    ])
  )
    return { options: [], fixedMask: 0, config: [] };
  const baseStrength = source.strength.value;
  const abilities = card.engine.icebreakerAbilities ?? [];
  const pumps = abilities.flatMap((ability) => {
    if (
      ability.kind !== "increase_strength" ||
      ability.amount <= 0 ||
      ability.variableAmount ||
      ability.consequences?.length ||
      ability.onUse?.some((effect) => effect.kind === "end_run")
    )
      return [];
    return [
      Math.ceil(Math.max(0, 4 - baseStrength) / ability.amount) *
        ability.cost.amount,
    ];
  });
  // An ordinary growing breaker is usable at strengths beyond the reference.
  if (pumps.length === 0) return { options: [], fixedMask: 0, config: [] };
  const pump = Math.min(...pumps);
  let fixedMask = 0;
  const fixedCosts = new Map<DeckBreakerType, number>();
  const configCosts = new Map<DeckBreakerType, number>();
  for (const ability of abilities) {
    if (
      ability.kind !== "break_subroutine" ||
      ability.special ||
      ability.additionalCost ||
      ability.strengthRequirement === "equal" ||
      ability.onUse?.some((effect) => effect.kind === "end_run") ||
      ability.onSuccessfulBreak?.some(
        (effect) =>
          effect.kind === "return_source_to_grip" ||
          (effect.kind === "lose_bits_from_stealth_sources" &&
            !effect.optionalIfUnavailable),
      )
    )
      continue;
    const matches = ability.matches;
    const actions =
      ability.breakTarget === "all_matching_subroutines"
        ? 1
        : Math.ceil(2 / Math.max(1, ability.count ?? 1));
    const cost =
      actions * ability.cost.amount +
      (ability.strengthRequirement === "ignore" ? 0 : pump);
    if (matches.kind === "selected_ice_subtype") {
      for (const kind of kinds.filter((kind) =>
        configurableDeckCoverageCandidates(profile)?.includes(kind),
      ))
        configCosts.set(
          kind,
          Math.min(cost, configCosts.get(kind) ?? Infinity),
        );
      continue;
    }
    const supported = kinds.filter(
      (kind) =>
        matches.kind === "any" ||
        (matches.kind === "ice_subtype" && matches.subtype === kind) ||
        (matches.kind === "ice_subtype_any_of" &&
          matches.subtypes.includes(kind)),
    );
    for (const kind of supported) {
      fixedMask |= maskOf(kind);
      fixedCosts.set(kind, Math.min(cost, fixedCosts.get(kind) ?? Infinity));
    }
  }
  const config = kinds.filter((kind) => configCosts.has(kind));
  const options: RigOption[] = [];
  if (config.length) {
    for (const kind of config) {
      const mask = fixedMask | maskOf(kind);
      const cost = Math.max(
        ...kinds
          .filter((k) => mask & maskOf(k))
          .map((k) =>
            k === kind
              ? Math.min(configCosts.get(k)!, fixedCosts.get(k) ?? Infinity)
              : fixedCosts.get(k)!,
          ),
      );
      options.push({
        mask,
        referenceCredits: source.numeric.installCost + cost,
      });
    }
  } else if (fixedMask) {
    options.push({
      mask: fixedMask,
      referenceCredits:
        source.numeric.installCost + Math.max(...fixedCosts.values()),
    });
  }
  return { options, fixedMask, config };
}

function candidateFor(
  id: number,
  count: number,
  side: DeckSide,
  matchCardPool: ApiMatchCardPool,
): Candidate | undefined {
  const runtime = RUNTIME_CARDS[id];
  if (
    !runtime ||
    runtime.side !== side ||
    runtime.type === "identity" ||
    !runtime.statuses.human_playable ||
    !runtime.statuses.ai_supported ||
    !runtime.statuses.deck_legal ||
    !matchCardPoolIncludes(matchCardPool, runtime.setId)
  )
    return undefined;
  const card = planningCardByDefinitionId(id);
  if (!card || card.side !== side) return undefined;
  const source = card.engine.characteristics;
  if (card.cardType === "agenda" && !knownPositive(source.numeric.agendaPoints))
    return undefined;
  const hint = catalogAiHintReadModelForCardId(id)?.hint;
  const signals = hint?.functionSignals ?? [];
  const price =
    card.cardType === "ice"
      ? source.numeric.rezCost
      : card.cardType === "operation" || card.cardType === "event"
        ? source.playCost?.kind === "fixed"
          ? source.playCost.credits
          : null
        : side === "corp"
          ? source.numeric.rezCost
          : source.numeric.installCost;
  const roleUses = uses(card);
  // From First Blood's typed facts, conditional use is not cheap immediate
  // income; choice-dependent effects receive no opening guarantee.
  const directIncome = roleUses.some(
    ({ effect, window }) =>
      effect.kind === "gain_credits" &&
      window.condition === null &&
      (window.use === "play"
        ? window.selection === null
        : window.costs.every(
            (cost) => cost.kind === "action" || cost.kind === "credit",
          )),
  );
  const economy =
    card.cardType !== "agenda" &&
    (directIncome ||
      has(
        signals,
        side === "corp"
          ? [...corpIncomeSignals, ...corpAdditionalIncomeSignals]
          : runnerEconomySignals,
      ));
  const risk =
    hint?.costProfile?.reserveRisk === "high" ||
    Boolean(hint?.breakerProfile?.randomOutcome);
  const earlyEconomy =
    economy &&
    knownPositive(price) &&
    price <= 3 &&
    !risk &&
    (directIncome ||
      has(
        signals,
        side === "corp" ? earlyCorpIncomeSignals : runnerEconomySignals,
      ));
  const support = side === "runner" ? runnerSupport(card) : [];
  const programSearch = support.some(
    (fact) =>
      fact.kind === "search" &&
      (fact.filter === "program" || fact.filter === "any_card"),
  );
  const search = programSearch || signals.includes("setup.search");
  const draw =
    signals.includes("setup.draw") ||
    roleUses.some(({ effect }) => effect.kind === "draw_cards");
  const ice = card.cardType === "ice";
  const etr = side === "corp" && ice && corpMechanics(card).stopsRun;
  const rig = reliableRigRoutes(card);
  return {
    id,
    count,
    type: card.cardType,
    signals,
    agenda: card.cardType === "agenda" ? (source.numeric.agendaPoints ?? 0) : 0,
    advance: source.numeric.advancementRequirement,
    price,
    memory: source.numeric.memoryCost,
    memoryBonus: source.memoryLimitBonus ?? 0,
    economy,
    earlyEconomy,
    draw,
    search,
    programSearch,
    ice,
    cheapIce: ice && knownPositive(price) && price <= 4,
    etr,
    rigOptions: rig.options,
    reliableFixedMask: rig.fixedMask,
    reliableConfig: rig.config,
    tagSource: signals.includes("tag.source"),
    tagPayoff: signals.includes("tag.payoff"),
    risk,
  };
}

function builder(
  input: SealedBotDeckbuildInput,
  candidates: readonly Candidate[],
): Builder {
  const remaining = new Map(candidates.map((card) => [card.id, card.count]));
  const picked = new Map<number, number>();
  let total = 0,
    step = 0;
  return {
    remaining,
    picked,
    total: () => total,
    available: (card) => remaining.get(card.id) ?? 0,
    pick(card) {
      const qty = remaining.get(card.id) ?? 0;
      if (qty <= 0) throw new Error("sealed_deckbuild_internal_stock");
      remaining.set(card.id, qty - 1);
      picked.set(card.id, (picked.get(card.id) ?? 0) + 1);
      total++;
    },
    count: (predicate) =>
      candidates.reduce(
        (n, card) => n + (predicate(card) ? (picked.get(card.id) ?? 0) : 0),
        0,
      ),
    choose(phase, eligible, score) {
      const scored = eligible
        .filter((card) => (remaining.get(card.id) ?? 0) > 0)
        .map((card) => ({ card, rank: score(card) }));
      if (!scored.length) return undefined;
      const best = Math.max(...scored.map((c) => c.rank));
      // Only comparably ranked candidates vary; more stocked titles receive
      // modest extra weight, not a rule/copy limit.
      const options = scored
        .filter((c) => c.rank >= best - 2)
        .map((c) => ({
          ...c,
          weight:
            (3 + c.rank - best) ** 2 * Math.min(3, remaining.get(c.card.id)!),
        }));
      const draw =
        random(input, phase, step++) *
        options.reduce((n, c) => n + c.weight, 0);
      let cursor = draw;
      for (const option of options) {
        cursor -= option.weight;
        if (cursor < 0) return option.card;
      }
      return options.at(-1)!.card;
    },
  };
}

/** Bounded agenda feasibility, not a synergy solver. Slots and points only. */
function agendaSums(
  candidates: readonly Candidate[],
  counts: ReadonlyMap<number, number>,
  maxCount: number,
  maxPoints: number,
): Set<number>[] {
  const possible = Array.from(
    { length: maxCount + 1 },
    () => new Set<number>(),
  );
  possible[0]!.add(0);
  for (const candidate of candidates)
    for (
      let copy = 0;
      copy < Math.min(maxCount, counts.get(candidate.id) ?? 0);
      copy++
    )
      for (let n = maxCount; n > 0; n--)
        for (const value of possible[n - 1]!)
          if (value + candidate.agenda <= maxPoints)
            possible[n]!.add(value + candidate.agenda);
  return possible;
}
function selectAgendas(
  input: SealedBotDeckbuildInput,
  candidates: readonly Candidate[],
  b: Builder,
  target: number,
  minimum: number,
): boolean {
  const agendas = candidates.filter((card) => card.type === "agenda");
  const other = candidates
    .filter((card) => card.type !== "agenda")
    .reduce((n, c) => n + c.count, 0);
  const minimumCount = Math.max(0, target - other);
  const maximumCount = Math.min(
    target,
    agendas.reduce((n, c) => n + c.count, 0),
  );
  const upper = agendas.reduce((n, c) => n + c.agenda * c.count, 0);
  if (maximumCount < minimumCount || upper < minimum) return false;
  const possible = agendaSums(agendas, b.remaining, maximumCount, upper);
  const targets = possible.flatMap((points, count) =>
    count < minimumCount
      ? []
      : [...points].filter((p) => p >= minimum).map((p) => ({ p, count })),
  );
  if (!targets.length) return false;
  const minPoints = Math.min(...targets.map((t) => t.p));
  const candidatesAtMinimum = targets.filter((t) => t.p === minPoints);
  // 8 is a composition preference, not a deck rule. Keep room for ICE and
  // economy unless the exact pool forces another number of agendas.
  const distance = Math.min(
    ...candidatesAtMinimum.map((t) => Math.abs(t.count - 8)),
  );
  const closest = candidatesAtMinimum
    .filter((t) => Math.abs(t.count - 8) === distance)
    .sort((a, b) => a.count - b.count);
  const selected =
    closest[Math.floor(random(input, "agenda-count") * closest.length)]!;
  let count = selected.count,
    points = selected.p;
  while (count > 0) {
    const choices = agendas.filter((card) => {
      if (!b.available(card) || card.agenda > points) return false;
      const rest = new Map(b.remaining);
      rest.set(card.id, b.available(card) - 1);
      return agendaSums(agendas, rest, count - 1, points - card.agenda)[
        count - 1
      ]!.has(points - card.agenda);
    });
    const next = b.choose("agenda", choices, (card) =>
      knownPositive(card.advance) ? Math.max(0, 12 - card.advance) : 0,
    );
    if (!next) return false;
    b.pick(next);
    count--;
    points -= next.agenda;
  }
  return points === 0;
}

function rigAt(
  input: SealedBotDeckbuildInput,
  candidates: readonly Candidate[],
  capacity: number,
  memorySupport: Candidate | null,
): Rig {
  type State = {
    mask: number;
    memory: number;
    credits: number;
    cards: Candidate[];
    quality: number;
  };
  const initial: State = {
    mask: 0,
    memory: 0,
    credits: memorySupport?.price ?? 0,
    cards: [],
    quality: -(memorySupport?.price ?? 0),
  };
  const states = new Map<string, State>([["0/0", initial]]);
  // Eight coverage masks and a small MU budget. Each source supplies at most
  // one configurable type per installed copy; no broad combinations or
  // stateful run/installation search.
  for (const candidate of candidates.filter(
    (c) => c.rigOptions.length && knownPositive(c.memory),
  )) {
    for (let copy = 0; copy < Math.min(3, candidate.count); copy++) {
      for (const from of [...states.values()])
        for (const option of candidate.rigOptions) {
          const mask = from.mask | option.mask,
            memory = from.memory + candidate.memory!;
          if (mask === from.mask || memory > capacity) continue;
          const key = mask + "/" + memory;
          const jitter =
            random(input, "primary-rig", candidate.id, copy, option.mask) * 1.5;
          const next: State = {
            mask,
            memory,
            credits: from.credits + option.referenceCredits,
            cards: [...from.cards, candidate],
            quality:
              from.quality -
              option.referenceCredits -
              candidate.memory! * 0.5 +
              jitter,
          };
          const old = states.get(key);
          if (!old || next.quality > old.quality) states.set(key, next);
        }
    }
  }
  const best = [...states.values()].sort(
    (a, b) =>
      bitCount(b.mask) - bitCount(a.mask) ||
      b.quality - a.quality ||
      a.memory - b.memory,
  )[0]!;
  return {
    mask: best.mask,
    memory: best.memory,
    capacity,
    referenceCredits: best.credits,
    cards: best.cards,
    memorySupport,
    quality: best.quality,
  };
}
function primaryRig(
  input: SealedBotDeckbuildInput,
  candidates: readonly Candidate[],
): Rig {
  const base = rigAt(input, candidates, neutralMemory, null);
  if (bitCount(base.mask) === 3) return base;
  // Include one printed, affordable additional-MU source only when it
  // improves simultaneous primary class coverage. This is static supply,
  // not a claim that the hardware is presently installed or affordable.
  const rigs = [
    base,
    ...candidates
      .filter(
        (card) =>
          card.type !== "program" &&
          card.memoryBonus > 0 &&
          knownPositive(card.price) &&
          card.price <= 7,
      )
      .map((card) =>
        rigAt(
          input,
          candidates,
          neutralMemory + Math.min(8, card.memoryBonus),
          card,
        ),
      ),
  ];
  return rigs.sort(
    (a, b) =>
      bitCount(b.mask) - bitCount(a.mask) ||
      b.quality - a.quality ||
      a.capacity - b.capacity,
  )[0]!;
}
function affordability(card: Candidate): number {
  return card.price === null ? 0 : Math.max(0, 7 - Math.min(7, card.price));
}

export function buildSealedBotDeck(
  input: SealedBotDeckbuildInput,
): SealedBotDeckbuildResult {
  if (
    !input ||
    !Array.isArray(input.pool) ||
    !isApiMatchCardPool(input.matchCardPool) ||
    (input.side !== "corp" && input.side !== "runner") ||
    (input.participant !== 0 && input.participant !== 1) ||
    !input.sessionId ||
    !input.buildId ||
    !/^[0-9a-f]{64}$/.test(input.seed)
  )
    return failure("invalid_pool");
  const stock = new Map<number, number>();
  for (const entry of input.pool) {
    if (
      !entry ||
      !Number.isSafeInteger(entry.cardId) ||
      entry.cardId <= 0 ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity <= 0 ||
      !Object.hasOwn(RUNTIME_CARDS, entry.cardId)
    )
      return failure("invalid_pool");
    const count = (stock.get(entry.cardId) ?? 0) + entry.quantity;
    if (!Number.isSafeInteger(count) || count > 254)
      return failure("invalid_pool");
    stock.set(entry.cardId, count);
  }
  const profile = classicFormatProfile("unlimited");
  const banned = new Set(profile.bannedCardIds ?? []);
  const candidates = [...stock]
    .sort(([a], [b]) => a - b)
    .flatMap(([id, count]) => {
      if (banned.has(id)) return [];
      const candidate = candidateFor(
        id,
        count,
        input.side,
        input.matchCardPool,
      );
      return candidate ? [candidate] : [];
    });
  const target = profile.minimumDeckCards[input.side];
  if (candidates.reduce((n, c) => n + c.count, 0) < target)
    return failure("insufficient_legal_cards");
  const b = builder(input, candidates);
  const fillRole = (
    phase: string,
    predicate: (c: Candidate) => boolean,
    max: number,
    rank: (c: Candidate) => number,
  ) => {
    while (b.total() < target && b.count(predicate) < max) {
      const card = b.choose(phase, candidates.filter(predicate), rank);
      if (!card) break;
      b.pick(card);
    }
  };
  let rig: Rig = {
    mask: 0,
    memory: 0,
    capacity: neutralMemory,
    referenceCredits: 0,
    cards: [],
    memorySupport: null,
    quality: 0,
  };
  if (input.side === "corp") {
    if (
      !selectAgendas(
        input,
        candidates,
        b,
        target,
        agendaPointBounds(target, profile).minimum,
      )
    )
      return failure("insufficient_agendas");
    const incomeRank = (c: Candidate) =>
      affordability(c) + (c.earlyEconomy ? 5 : 0) - (c.risk ? 3 : 0);
    const iceRank = (c: Candidate) =>
      affordability(c) +
      (c.etr ? 5 : 0) +
      (c.cheapIce ? 2 : 0) +
      (has(c.signals, icePressureSignals) ? 1 : 0) +
      (c.signals.includes("economy.rez_discount") ? 1 : 0);
    fillRole("early-income", (c) => c.earlyEconomy, 4, incomeRank);
    fillRole("early-ice", (c) => c.ice, 8, iceRank);
    fillRole("income", (c) => c.economy, 10, incomeRank);
    fillRole("ice", (c) => c.ice, 17, iceRank);
    // Complementary tag source/payoff is a small tie preference only after
    // basic income and defense, not a combination search.
    while (b.total() < target) {
      const source = b.count((c) => c.tagSource) > 0,
        payoff = b.count((c) => c.tagPayoff) > 0;
      const card = b.choose(
        "corp-support",
        candidates.filter((c) => c.type !== "agenda"),
        (c) =>
          affordability(c) +
          (has(c.signals, scoreAccelerationSignals) ? 2 : 0) +
          (c.earlyEconomy && b.count((x) => x.economy) < 12 ? 3 : 0) +
          (c.ice && b.count((x) => x.ice) < 19 ? 3 : 0) +
          ((source && c.tagPayoff) || (payoff && c.tagSource) ? 2 : 0) -
          Math.max(0, (b.picked.get(c.id) ?? 0) - 1),
      );
      if (!card) break;
      b.pick(card);
    }
  } else {
    rig = primaryRig(input, candidates);
    if (rig.memorySupport) b.pick(rig.memorySupport);
    for (const card of rig.cards) b.pick(card);
    fillRole(
      "runner-income",
      (c) => c.economy,
      12,
      (c) => affordability(c) + (c.earlyEconomy ? 4 : 0) - (c.risk ? 3 : 0),
    );
    fillRole(
      "runner-draw-search",
      (c) => c.draw || c.search,
      7,
      (c) =>
        affordability(c) +
        (c.programSearch && rig.mask ? 3 : 0) +
        (c.draw ? 2 : 0),
    );
    // Keep an affordable backup in the corresponding role where actually present.
    for (const kind of kinds)
      fillRole(
        "backup-" + kind,
        (c) => c.rigOptions.some((option) => option.mask & maskOf(kind)),
        2,
        (c) =>
          Math.max(
            0,
            15 -
              Math.min(
                ...c.rigOptions.map((option) => option.referenceCredits),
              ),
          ) - (c.memory ?? 3),
      );
    while (b.total() < target) {
      const card = b.choose(
        "runner-support",
        candidates,
        (c) =>
          affordability(c) +
          (c.economy && b.count((x) => x.economy) < 14 ? 3 : 0) +
          ((c.draw || c.search) && b.count((x) => x.draw || x.search) < 9
            ? 3
            : 0) +
          (c.programSearch && rig.mask ? 1 : 0) +
          (c.memoryBonus > 0 && b.count((x) => x.memoryBonus > 0) < 2 ? 2 : 0) +
          (has(c.signals, [
            "defense.trace_defense",
            "defense.tag_prevention",
            "defense.damage_prevention",
          ])
            ? 1
            : 0) -
          (c.type === "program" ? Math.max(0, (c.memory ?? 4) - 1) : 0) -
          Math.max(0, (b.picked.get(c.id) ?? 0) - 1) -
          (c.risk ? 2 : 0),
      );
      if (!card) break;
      b.pick(card);
    }
  }
  if (b.total() !== target) return failure("insufficient_legal_cards");
  const cards = [...b.picked]
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
  const deck: EditableDeck = {
    deckId: input.buildId,
    deckVersion: "1",
    name: "Sealed Bot",
    side: input.side,
    identityCardId: input.side === "corp" ? 3 : 587,
    cardPoolSnapshotId: profile.cardPoolSnapshotId,
    cardPoolVersion: input.matchCardPool,
    formatProfileId: profile.profileId,
    ...(profile.version ? { formatProfileVersion: profile.version } : {}),
    cards,
    createdAt: input.createdAt ?? "",
    updatedAt: input.createdAt ?? "",
  };
  const validation = validateEditableDeck(deck, {
    cardsById: RUNTIME_CARDS,
    profile,
    matchCardPool: input.matchCardPool,
    requireAiSupported: true,
  });
  if (!validation.ok) return failure("validation_failed");
  // Use the existing First Blood list-level binding/facts as independent
  // final analysis, not a new game-in-progress strategy owner.
  const facts = analyzeFirstBlood(deck, {
    format: "unlimited",
    pool: input.matchCardPool,
    agendaPointsToWin: 7,
    traceRules: null,
  });
  if (facts.status !== "ready") return failure("validation_failed");
  const staticCoverage = deckBreakerCoverage(
    candidates.map((card) => ({
      quantity: b.picked.get(card.id) ?? 0,
      accessBreakerCoverageBlocked: card.rigOptions.length === 0,
      functionSignals: kinds
        .filter((kind) => card.reliableFixedMask & maskOf(kind))
        .map((kind) => "breaker." + kind),
      ...(card.reliableConfig.length
        ? { configurableCoverageCandidates: card.reliableConfig }
        : {}),
    })),
  );
  const primaryRigTypes = kinds.filter((kind) => rig.mask & maskOf(kind));
  return {
    ok: true,
    revision: SEALED_DECKBUILD_REVISION,
    deck: { ...deck, validationStatus: "valid" },
    diagnostics: {
      cards: facts.profile.totalCards,
      agendaPoints: facts.profile.agendaPoints ?? 0,
      ice: b.count((c) => c.ice),
      affordableIce: b.count((c) => c.cheapIce),
      cheapEndTheRun: b.count((c) => c.cheapIce && c.etr),
      economy: b.count((c) => c.economy),
      earlyEconomy: b.count((c) => c.earlyEconomy),
      drawSupport: b.count((c) => c.draw),
      searchSupport: b.count((c) => c.search),
      primaryRigTypes,
      primaryRigMemory: rig.memory,
      primaryRigCapacity: rig.capacity,
      primaryRigReferenceCredits: rig.referenceCredits,
      maximumStaticBreakerTypes: staticCoverage.maximumSimultaneousTypes,
      reliableBreakerCopies: b.count((c) => c.rigOptions.length > 0),
      missingPrimaryRigTypes:
        input.side === "runner"
          ? kinds.filter((kind) => !primaryRigTypes.includes(kind))
          : [],
    },
  };
}
