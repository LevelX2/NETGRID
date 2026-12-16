import assert from "node:assert/strict";
import { fitPaired, predictPaired } from "./corp-opening-model.mjs";

const schema = "corp-midgame-linear-v1";
const names = [
  "defense",
  "score",
  "freeIncome",
  "shortfall",
  "clicksLeft",
  "hqRisk",
  "sitePressure",
  "breakers",
  "runnerCash",
  "remotePressure",
  "scorePoints",
  "direct",
  "advance",
  "finishes",
  "funded",
  "gain",
  "deckFit",
  "toolsReady",
  "activeStrategy",
  "knownWindow",
  "exposure",
  "terminal",
  "rez",
  "agendaRisk",
  "closingReserve",
];
const roles = ["defense", "score", "economy"];

export function vectors(input) {
  assert.equal(input.schema, "corp-strategy-options-v2");
  const { alternatives: opts, context: c } = input;
  const p = c.position;
  assert(p.turnSerial > 0 && p.clicks > 0);
  const portfolio = input.portfolio === true;
  assert(
    opts.length >= 2 &&
      (portfolio ||
        (opts.length <= 3 &&
          new Set(opts.map((o) => o.role)).size === opts.length)),
  );
  return opts.map((o) => {
    assert(
      roles.includes(o.role) ||
        (portfolio &&
          ["ambush", "hand", "remote", "purge", "punish"].includes(o.role)),
    );
    const d = Number(o.role === "defense"),
      s = Number(o.role === "score"),
      e = Number(o.role === "economy");
    const a = o.score,
      f = o.funding;
    const w = o.runnerWindow;
    assert(typeof w.known === "boolean");
    const guard = w.known ? w.profile.defenseFirst : null;
    if (!w.known) assert(typeof w.reason === "string" && w.reason.length);
    const target =
      o.site === "hq"
        ? p.hqPressure
        : o.site === "rd"
          ? p.rdPressure
          : o.site === "remote" || o.site === "new"
            ? p.remotePressure
            : 0;
    const goal =
      o.role === "hand"
        ? "find_material"
        : d
          ? o.site === "remote" || o.site === "new"
            ? "protected_score"
            : "central_protection"
          : e
            ? "fund_setup"
            : a?.direct
              ? "accelerated_score"
              : "protected_score";
    const deck = c.deck.automatic.opportunities.find((z) => z.goal === goal);
    const stock = c.tools.find((z) => z.goal === goal);
    assert(deck && stock);
    const reserve =
      c.intent.reserve.kind === "credits" ? c.intent.reserve.required : 0;
    const creditClaim = o.forecast.reserve?.requiredCredits ?? 0;
    const gap = Math.max(
      0,
      Math.max(creditClaim, reserve) - o.forecast.remainingCredits.minimum,
    );
    const v = [
      d,
      s,
      e * Math.max(0, reserve - p.corpCredits),
      gap,
      o.forecast.remainingClicks.minimum,
      d * p.hqAgendas * p.hqPressure,
      target,
      d * p.visibleBreakers,
      d * p.runnerCredits,
      s * p.remotePressure,
      a ? a.points : 0,
      Number(!!a?.direct),
      Number(a?.phase === "advance_agenda"),
      Number(o.forecast.steps.some((t) => t.use === "score_agenda")),
      Number(!!o.protection?.funded),
      f ? f.gain : 0,
      Number(!deck.missing.length),
      Number(
        stock.groups.length > 0 && stock.groups.every((g) => g.inHand > 0),
      ),
      Number(
        d
          ? c.intent.active === "corp.ice_tax_glacier"
          : s
            ? ["corp.remote_scoring", "corp.fast_advance"].includes(
                c.intent.active,
              )
            : !c.intent.reserve.satisfied,
      ),
      Number(w.known),
      guard ? guard.exposure : 0,
      guard ? Number(guard.terminal) : 0,
      guard ? guard.rez : 0,
      guard?.agendaAccess ?? 0,
      w.known ? Number(w.profile.keepingScore === null) : 0,
    ];
    assert(
      v.length === names.length && v.every(Number.isFinite),
      "midgame:features",
    );
    return v;
  });
}

// Use one common utility per offer. Mirrored differences enforce zero
// intercept, with each original game retaining identical sample weight.
export function train(samples) {
  const rows = samples.flatMap(({ input, left, right, delta }) => {
    const v = vectors(input);
    assert(left !== right && v[left] && v[right]);
    const diff = v[left].map((n, i) => n - v[right][i]);
    return [
      { input: diff, delta },
      { input: diff.map((x) => -x), delta: -delta },
    ];
  });
  const model = fitPaired(rows, names, (x) => x, schema);
  assert(model.intercept === 0 && model.means.every((x) => x === 0));
  return { ...model, pairs: samples.length };
}
export function evaluate(model, input) {
  return vectors(input).map((v) =>
    predictPaired(model, v, names, (x) => x, schema),
  );
}
