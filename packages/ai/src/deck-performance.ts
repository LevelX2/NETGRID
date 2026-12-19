import { createHash } from "node:crypto";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { GameEvent, GameState, LegalAction, Side } from "@netgrid/shared";

// Generation 1 was the historical, card-list-based report.
export const measurementVersion = 2;
export const sides = ["runner", "corp"] as const;
type Pair<T> = Record<Side, T>;

export type PerformancePlayer = {
  deckId: string;
  controller: "human" | "ai" | "random_legal_bot";
  difficulty: string | null;
  profile: string | null;
  snapshot: string;
  deckVersion: string | null;
};

type Economy = { net: number; clicks: number; unassigned: number };
export type PerformanceTurn = {
  serial: number;
  side: Side;
  complete: boolean;
  plays: number;
  installs: number;
  accesses: number;
  advances: number;
  agenda: boolean;
  progress: boolean;
  // Passive income can arrive in the opponent's turn.
  economy: Pair<Economy>;
};

export type PerformanceResult = {
  status: "finished" | "interrupted" | "invalid";
  winner: GameState["winner"];
  reason: string;
  points: Pair<number>;
  finalHash: string;
  replayOk: boolean | null;
};

export type PerformanceGame = PerformanceResult & {
  version: number;
  matchId: string;
  seed: string;
  format: string;
  rules: string;
  traceRules: string | null;
  engine: string;
  ai: string;
  target: number;
  players: Pair<
    PerformancePlayer & { hash: string; name: string; listHash: string }
  >;
  turns: PerformanceTurn[];
};

function emptyEconomy(): Economy {
  return { net: 0, clicks: 0, unassigned: 0 };
}

function begin(state: GameState): PerformanceTurn {
  if (state.turnSerial === undefined) throw Error("performance_turn_missing");
  return {
    serial: state.turnSerial,
    side: state.activeSide,
    complete: false,
    plays: 0,
    installs: 0,
    accesses: 0,
    advances: 0,
    agenda: false,
    progress: false,
    economy: { runner: emptyEconomy(), corp: emptyEconomy() },
  };
}

const installation = new Set(["serverRoot", "serverIce", "rig"]);
const direct = new Set(["install_card", "play_operation", "play_event"]);
const agendaActions = new Set(["access_card", "steal_agenda", "score_agenda"]);

// Only concrete pool-income mechanics qualify. Discounts, recurring pools,
// temporary grants and printed credit costs are not liquid income.
const incomeKinds = new Set([
  "gain_credits",
  "take_hosted_credits",
  "optional_reveal_grip_hardware_for_reward",
  "gain_credits_after_unsuccessful_run_on_same_fort",
  "three_dice_gain_credits",
  "gain_credits_per_two_counters",
  "gain_credits_per_advancement_counter_on_source",
  "gain_credits_for_runner_trash_history",
  "gain_credits_from_stolen_agenda_advancement_history",
  "start_turn_trash_for_credits",
  "trash_own_rezzed_ice_for_credits",
  "trash_own_installed_cards_for_credits",
  "trash_cards_from_grip_for_credits",
  "shuffle_selected_hq_agendas_into_rd_gain_credits",
  "show_hq_agendas_for_credits",
  "reveal_installed_ice_subtype_for_credits",
  "do_the_drine_unpreventable_core_damage_for_credits",
  "split_roll_between_credits_and_set_aside_dice",
  "successful_run_end_credit_resource",
]);
function producesCredits(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const fact = value as Record<string, unknown>;
  if (
    typeof fact.kind === "string" &&
    incomeKinds.has(fact.kind) &&
    fact.recipient !== "opponent"
  )
    return true;
  return !!(
    fact.gainCredits ||
    fact.gainCreditsOnRez ||
    fact.saleCredits ||
    fact.runnerCentralRunCreditBanks ||
    fact.startTurnTakeCredits ||
    fact.successfulRunRunnerCreditGain ||
    Object.values(fact).some(producesCredits)
  );
}
const incomeCache = new Map<number, boolean>();
function incomeCard(
  id: number | undefined,
  action: LegalAction,
  side = action.side,
): boolean {
  if (id === undefined) return false;
  const card = planningCardByDefinitionId(id);
  if (!card || card.side !== side) return false;
  if (card.cardType === "agenda") {
    // Scoring a money agenda is still a scoring action.
    return (
      !["score_agenda", "install_card", "advance_card"].includes(action.type) &&
      !!card.engine.abilities?.some(
        (a) => a.kind === "activated" && producesCredits(a),
      )
    );
  }
  if (!incomeCache.has(id)) incomeCache.set(id, producesCredits(card.engine));
  return incomeCache.get(id)!;
}

function centralBankPayout(raw: unknown) {
  if (raw === undefined) return 0;
  if (typeof raw !== "string") throw Error("performance_bank_receipt");
  const receipts: unknown = JSON.parse(raw);
  if (!Array.isArray(receipts)) throw Error("performance_bank_receipt");
  let sum = 0;
  for (const r of receipts) {
    if (
      !Number.isSafeInteger(r?.amount) ||
      r.amount < 0 ||
      !Number.isSafeInteger(r.sourceDefinitionId)
    )
      throw Error("performance_bank_receipt");
    sum += r.amount;
  }
  return sum;
}

/** Native snapshot hashes can include timestamps or be legacy deck IDs. */
export function deckListHash(state: GameState, side: Side) {
  const ids = Object.values(state.cardInstances)
    .filter((card) => card.owner === side)
    .map((card) => card.definitionId)
    .sort((a, b) => a - b);
  return createHash("sha256")
    .update(JSON.stringify([side, ids]))
    .digest("hex");
}

// Keep the declared deck identity separate from the list fingerprint. A copy
// of a standard deck keeps its own ID even when every card is identical.
const standards = new Map(
  standardDeckCatalogData.decks.map((d) => [d.standardDeckId, d]),
);
export function isStandardDeckId(id: string, side: Side) {
  return standards.get(id)?.side === side;
}
export function standardPerformanceDeck(id: string, side: Side, hash: string) {
  const deck = standards.get(id);
  if (!deck || deck.side !== side) return;
  const ids = [
    deck.identityCardId,
    ...deck.cards.flatMap((c) => Array<number>(c.quantity).fill(c.cardId)),
  ].sort((a, b) => a - b);
  if (
    createHash("sha256")
      .update(JSON.stringify([side, ids]))
      .digest("hex") === hash
  )
    return { name: deck.name, version: deck.version };
}

export function performanceDeckVersion(
  side: Side,
  id: string,
  listHash: string,
  declared: string | null,
) {
  const standard = standardPerformanceDeck(id, side, listHash);
  if (standard) return standard.version;
  if (!declared || (standards.has(id) && declared === "1"))
    return `list-${listHash}`;
  return declared;
}

export function createPerformanceObserver() {
  const turns: PerformanceTurn[] = [];
  let lists: Pair<string> | undefined;
  const origins: Partial<Pair<number | undefined>> = {};
  let version = 0;

  function observe(before: GameState, after: GameState, event: GameEvent) {
    if (
      before.stateVersion !== version ||
      after.stateVersion !== version + 1 ||
      event.stateVersionBefore !== version ||
      event.stateVersionAfter !== version + 1 ||
      before.matchId !== after.matchId
    )
      throw Error("performance_transition_gap");
    if (version === 0)
      lists = {
        runner: deckListHash(before, "runner"),
        corp: deckListHash(before, "corp"),
      };
    version++;
    if (before.phase === "setup" || before.timingPoint.startsWith("setup."))
      return;
    const action = (event.privatePayload?.runner?.legalAction ??
      event.privatePayload?.corp?.legalAction) as LegalAction | undefined;
    if (!action || !sides.includes(action.side) || !Array.isArray(action.costs))
      throw Error("performance_action_missing");
    if (!turns.length) turns.push(begin(before));
    const turn = turns.at(-1)!;
    // Reaction windows temporarily change activeSide within the same turn.
    if (turn.serial !== before.turnSerial) throw Error("performance_turn_gap");
    const { side, type } = action;
    const own = side === turn.side;
    if (own && direct.has(type)) turn.plays++;
    if (own && side === "runner" && type === "access_card") {
      turn.accesses++;
      turn.progress = true;
    }
    const scored = after[turn.side].scoreArea.some(
      (id) => !before[turn.side].scoreArea.includes(id),
    );
    if (scored) {
      turn.progress = true;
      if (agendaActions.has(type)) turn.agenda = true;
    }
    for (const instance of Object.values(after.cardInstances)) {
      if (instance.controller !== turn.side) continue;
      const prev = before.cardInstances[instance.instanceId];
      if (
        installation.has(instance.zone.zone) &&
        (!prev ||
          !installation.has(prev.zone.zone) ||
          prev.installedAtTurnSerial !== instance.installedAtTurnSerial)
      ) {
        turn.installs++;
        turn.progress = true;
      }
      if (
        own &&
        side === "corp" &&
        instance.advancementCounters > (prev?.advancementCounters ?? 0) &&
        planningCardByDefinitionId(instance.definitionId)?.cardType === "agenda"
      ) {
        turn.progress = true;
        if (type === "advance_card") turn.advances++;
      }
    }

    const source = (
      before.cardInstances[action.source] ??
      (typeof action.payload?.cardId === "string"
        ? before.cardInstances[action.payload.cardId]
        : undefined)
    )?.definitionId;
    const credited = event.publicPayload.sourceDefinitionId;
    const continuation = /choice|select_|payment|^done$/.test(type);
    if (!continuation) origins[side] = source;
    const origin =
      source ?? credited ?? (continuation ? origins[side] : undefined);
    const economic = type === "gain_credit" || incomeCard(origin, action);
    const clicks = action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0);
    if (economic)
      turn.economy[side].clicks += clicks || Number(type === "gain_credit");
    const payout = centralBankPayout(
      event.publicPayload.runnerCentralRunCreditBanksPaidJson,
    );
    for (const s of sides) {
      const row = turn.economy[s];
      const delta = after[s].credits - before[s].credits;
      const attributed =
        (side === s && economic) ||
        (credited !== undefined && incomeCard(credited, action, s));
      if (attributed) row.net += delta;
      else if (s === "runner" && payout) row.net += payout;
      else if (
        delta > 0 &&
        !source &&
        credited === undefined &&
        ![
          "score_agenda",
          "gain_credit",
          "jack_out",
          "continue_run",
          "draw_card",
        ].includes(type)
      )
        row.unassigned += delta;
    }
    if (after.turnSerial !== before.turnSerial) {
      turn.complete = true;
      turns.push(begin(after));
    }
  }

  function finish(
    state: GameState,
    players: Pair<PerformancePlayer>,
    result: PerformanceResult,
  ): PerformanceGame {
    if (state.stateVersion !== version || !state.deckMetadata)
      throw Error("performance_incomplete");
    const player = (s: Side) => {
      const listHash = version === 0 ? deckListHash(state, s) : lists![s];
      const source = players[s];
      if (!source.deckId?.trim())
        throw Error("performance_deck_identity_missing");
      return {
        ...source,
        deckVersion: performanceDeckVersion(
          s,
          source.deckId,
          listHash,
          source.deckVersion,
        ),
        hash: state.deckMetadata![s].deckHash,
        name: state.deckMetadata![s].deckName,
        listHash,
      };
    };
    return {
      version: measurementVersion,
      matchId: state.matchId,
      seed: state.seed,
      format: state.rulesFormatId,
      rules: state.baseline.rulesVersion,
      traceRules: state.traceRulesProfile ?? null,
      engine: state.baseline.engineSchemaVersion,
      ai: state.baseline.aiControllerSchemaVersion,
      target: state.agendaPointsToWin,
      players: { runner: player("runner"), corp: player("corp") },
      turns,
      ...result,
    };
  }
  return { observe, finish };
}

export function deckMetrics(game: PerformanceGame, side: Side) {
  const own = game.turns.filter((t) => t.side === side);
  const complete = own.filter((t) => t.complete);
  const economy = emptyEconomy();
  for (const turn of game.turns) {
    const e = turn.economy[side];
    economy.net += e.net;
    economy.clicks += e.clicks;
    economy.unassigned += e.unassigned;
  }
  let installed = 0,
    objective = false,
    tempo: number | null = null,
    plays = 0;
  for (const [index, t] of own.entries()) {
    installed += t.installs;
    objective ||= t.accesses + t.advances > 0;
    plays += t.plays;
    if (t.agenda || (installed >= 2 && objective)) tempo ??= index + 1;
  }
  const points = game.winner === side ? game.target : game.points[side];
  return {
    turns: own.length,
    complete: complete.length,
    points,
    ...economy,
    economy:
      economy.clicks && !economy.unassigned
        ? economy.net / economy.clicks
        : null,
    throughput: own.length ? plays / own.length : null,
    tempo,
    flow: complete.length
      ? (100 * complete.filter((t) => t.progress).length) / complete.length
      : null,
    effectiveness:
      own.length && game.status === "finished"
        ? (10 * points) / own.length
        : null,
  };
}
