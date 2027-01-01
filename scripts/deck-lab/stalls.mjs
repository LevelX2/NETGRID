import { check } from "./plan.mjs";

const sides = ["runner", "corp"];
export const defaults = { notice: 3, review: 5, debug: 8, urgent: 12 };
export function thresholds(overrides = {}) {
  check(
    overrides &&
      typeof overrides === "object" &&
      !Array.isArray(overrides) &&
      Object.keys(overrides).every((k) => Object.hasOwn(defaults, k)),
    "lab_threshold_keys",
  );
  const t = { ...defaults, ...overrides };
  const a = Object.values(t);
  check(
    a.every((v, i) => Number.isSafeInteger(v) && v > 0 && (!i || v > a[i - 1])),
    "lab_threshold_order",
  );
  return t;
}

// Only completed own turns extend a streak. Opposing reactions do not
// advance the counter. Keep every interval, including a trailing one.
export function intervals(turns, t = defaults) {
  const result = [];
  for (const side of sides) {
    let start,
      own = 0;
    function finish() {
      if (start) result.push(start);
      start = undefined;
    }
    for (const turn of turns) {
      if (turn.side !== side) continue;
      own++;
      if (!turn.complete || turn.progress) {
        finish();
        continue;
      }
      start ??= {
        side,
        from: own,
        first: turn.serial,
        length: 0,
        clicks: 0,
        net: 0,
        plays: 0,
      };
      start.to = own;
      start.last = turn.serial;
      start.length++;
      start.clicks += turn.economy[side].clicks;
      start.net += turn.economy[side].net;
      start.plays += turn.plays;
    }
    finish();
  }
  return rank(result, t);
}

function rank(pauses, t) {
  const result = pauses
    .filter((a) => a.length >= t.notice)
    .map((a) => ({
      ...a,
      priority: Object.keys(t)
        .filter((k) => a.length >= t[k])
        .at(-1),
    }));
  for (const a of result)
    a.overlap = result.some(
      (b) => a.side !== b.side && a.first <= b.last && b.first <= a.last,
    );
  return result.sort((a, b) => b.length - a.length || a.first - b.first);
}
export function flagGame(g, metrics, t = defaults) {
  return {
    pauses: g.pauses ? rank(g.pauses, t) : intervals(g.turns, t),
    noStart: sides.filter((side) => metrics[side].tempo === null),
    alternateEnd: g.reason !== "agenda_points" ? g.reason : null,
  };
}
export function triage(games, t = defaults) {
  const all = games.map(({ x, g, metrics }) => ({
    case: x.key,
    block: x.b,
    decks: sides.map((s) => g.players[s].name),
    winner: g.winner,
    pairing: [g.players.runner.listHash, g.players.corp.listHash].join("/"),
    ...flagGame(g, metrics, t),
  }));
  const repeat = new Map();
  for (const a of all) {
    for (const s of sides)
      if (a.pauses.some((v) => v.side === s && v.length >= t.review)) {
        const k = a.pairing + s;
        repeat.set(k, (repeat.get(k) ?? 0) + 1);
      }
  }
  for (const a of all)
    for (const v of a.pauses) v.repeated = repeat.get(a.pairing + v.side) ?? 0;
  const priority = (a) => a.pauses[0]?.length ?? 0;
  const candidates = all
    .filter((a) => priority(a) >= t.review)
    .sort(
      (a, b) =>
        priority(b) - priority(a) ||
        b.pauses[0].repeated - a.pauses[0].repeated ||
        a.block - b.block,
    );
  const counts = Object.fromEntries(
    Object.entries(t).map(([k, n]) => [
      k,
      all.filter((a) => priority(a) >= n).length,
    ]),
  );
  return {
    thresholds: t,
    games: all.length,
    counts,
    candidates,
    observations: all.filter(
      (a) =>
        priority(a) < t.review &&
        (priority(a) || a.noStart.length || a.alternateEnd),
    ),
  };
}
