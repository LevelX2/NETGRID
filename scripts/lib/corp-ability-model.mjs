import assert from "node:assert/strict";
import { vectors as baseVectors } from "./corp-midgame-model.mjs";
import { fitPaired, predictPaired } from "./corp-opening-model.mjs";

const schema = "corp-midgame-abilities-v1";
const flags = [
  "reviewed",
  "sharedCounter",
  "expiresIncome",
  "clickPayout",
  "surplusClicks",
  "requiresPriorInstall",
  "laterPayout",
  "scoreIncome",
  "conditionalStop",
  "rezIncome",
];
const names = [
  ...Array.from({ length: 25 }, (_, i) => "midgame_v1_" + i),
  "held",
  "prepared",
  "live",
  "fundedPartner",
  "exposedPair",
  "agendaDiscount",
  "advancement",
  "icePartner",
  "agendaConversion",
  "installmentDue",
  ...flags,
];
const extra = [
  "remote",
  "hand",
  "purge",
  "ambush",
  "punish",
  "setupCredits",
  "setupClicks",
  "earmarked",
  "freeCashAtTarget",
  "scoreDeadline",
  "saleSetup",
  "saleClicks",
  "saleReturn",
  "saleRez",
  "saleCovered",
  "saleUnknown",
  "saleRecovery",
  "siteNew",
  "scheduleTurns",
  "scheduleIncome",
  "reachedMilestone",
  "actualFollowUp",
  "gapBefore",
  "gapAfter",
  "reserveGain",
  "surplus",
  "timely",
  "clicksAfterReceipt",
  "protectedSales",
  "netSale",
  "saleFinancesNeed",
  "defenseTarget",
  "scoreTarget",
  "layerRez",
  "layerGap",
];
const portfolioNames = [...names, ...extra];
const portfolioSchema = "corp-strategy-portfolio-v2";
const outlookSchema = "corp-strategy-portfolio-v3";
const outlookNames = [
  ...portfolioNames,
  "resolved",
  "nativeSteps",
  "financedFollowup",
  "pointsDelta",
  "freeDelta",
  "clicksSpent",
  "layersDelta",
  "agendaDelta",
  "advancesDelta",
  "nextTurn",
  "secondTurn",
  "measuredRisk",
  "exposed",
  "terminalAttack",
  "hqAccess",
  "rdAccess",
  "remoteAccess",
  "jointRez",
  "closingOpportunity",
  "lateExposure",
];
const position = (x) => x.alternatives.some((o) => o.outlook !== undefined);
export function vectors(input) {
  const withPosition = position(input);
  if (withPosition)
    assert(
      input.portfolio && input.alternatives.every((o) => o.outlook),
      "ability:mixed_outlook",
    );
  const base = baseVectors(input);
  return base.map((v, i) => {
    const o = input.alternatives[i],
      a = o.abilities;
    assert(
      a &&
        ["held", "prepared", "live"].every((k) => Array.isArray(a[k])) &&
        flags.every((k) => typeof a[k] === "boolean"),
      "ability:missing_evidence",
    );
    const pair = !!(a.prepared.length || a.live.length);
    const funded =
      o.forecast.remainingCredits.minimum >=
      (o.forecast.reserve?.requiredCredits ?? 0);
    const out = [
      ...v,
      Number(a.held.length > 0),
      Number(a.prepared.length > 0),
      Number(a.live.length > 0),
      Number(pair && funded),
      Number(
        pair &&
          o.runnerWindow.known &&
          o.runnerWindow.profile.defenseFirst.terminal,
      ),
      Number(
        [...a.prepared, ...a.live].some(
          (k) => k === "discount_fort" || k === "discount_scored",
        ),
      ),
      Number(
        [...a.prepared, ...a.live].some(
          (k) => k === "transfer" || k === "placement" || k === "extra_click",
        ),
      ),
      Number(
        [...a.prepared, ...a.live].some((k) =>
          [
            "score_fort",
            "score_boost",
            "score_rez",
            "score_reveal",
            "ice_chain",
          ].includes(k),
        ),
      ),
      Number(a.prepared.includes("convert_agendas")),
      Number(a.live.includes("installment")),
      ...flags.map((k) => Number(a[k])),
    ];
    if (input.portfolio) {
      assert(Object.hasOwn(o, "creditUse"), "ability:missing_credit_use");
      const use = o.creditUse;
      const f = o.funding,
        s = o.liquidation,
        r = input.context.intent.reserve;
      const tied =
        !!f && ["score", "defense", "prepare_operation"].includes(f.kind);
      out.push(
        ...extra.slice(0, 5).map((k) => Number(o.role === k)),
        o.immediate.credits,
        o.immediate.clicks,
        Number(tied),
        Number(
          !tied &&
            o.role === "economy" &&
            f?.gain > 0 &&
            r.kind === "credits" &&
            r.satisfied,
        ),
        Number(!!o.score?.closeout),
        Number(!!s),
        s?.saleClicks ?? 0,
        s?.conditionalCredits ?? 0,
        s?.remainingRez ?? 0,
        Number(s?.currentProtection === "preserved"),
        Number(s?.currentProtection === "unknown"),
        Number(!!s?.recoveryInHand),
        Number(o.site === "new"),
        o.campaign?.horizonTurns ?? 0,
        o.campaign?.projectedNetCredits ?? 0,
        Number(!!use?.closes),
        Number(!!use?.enables),
        use?.missingBefore ?? 0,
        use?.shortfall ?? 0,
        use?.reserveGain ?? 0,
        Number(!!use?.surplus),
        Number(!!use?.onTime),
        use?.clicksLeft ?? 0,
        s?.protectedSales ?? 0,
        s?.creditsAfterSale != null
          ? s.creditsAfterSale - input.context.position.corpCredits
          : 0,
        Number(!!s && !!use?.closes),
        Number(use?.beneficiary === "defense"),
        Number(use?.beneficiary === "score"),
        o.installation?.rez ?? 0,
        o.installation?.shortfall ?? 0,
      );
    }
    if (withPosition) {
      const { steps, before: b, after: t, stop } = o.outlook,
        r = t.attack;
      assert(Array.isArray(steps) && steps.length <= 4);
      out.push(
        Number(stop === "turn_complete" || stop === "game_over"),
        steps.length,
        Number(o.outlook.unlocked?.length > 0),
        t.points - b.points,
        t.free - b.free,
        b.clicks - t.clicks,
        t.ice - b.ice,
        t.agendas - b.agendas,
        t.progress - b.progress,
        t.nextTurn,
        t.secondTurn,
        Number(!!r),
        r?.exposure ?? 0,
        Number(!!r?.terminal),
        r?.hq ?? 0,
        r?.rd ?? 0,
        r?.remote ?? 0,
        r?.rez ?? 0,
        input.context.pointsToWin - t.points <= 2 ? t.nextTurn : 0,
        input.context.pointsToWin - t.runnerPoints <= 2
          ? (r?.exposure ?? 0)
          : 0,
      );
    }
    assert(
      out.length ===
        (withPosition ? outlookNames : input.portfolio ? portfolioNames : names)
          .length && out.every(Number.isFinite),
      "ability:invalid_vector",
    );
    return out;
  });
}
export function train(samples) {
  const rows = samples.flatMap(({ input, left, right, delta }) => {
    const v = vectors(input);
    assert(left !== right && v[left] && v[right] && [-1, 0, 1].includes(delta));
    const d = v[left].map((x, i) => x - v[right][i]);
    return [
      { input: d, delta },
      { input: d.map((n) => -n), delta: -delta },
    ];
  });
  const portfolio = samples[0]?.input.portfolio === true;
  const outlook = samples.length > 0 && position(samples[0].input);
  assert(
    samples.every((s) => position(s.input) === outlook),
    "ability:mixed_outlook",
  );
  assert(
    samples.every((s) => (s.input.portfolio === true) === portfolio),
    "ability:mixed_scope",
  );
  const model = fitPaired(
    rows,
    outlook ? outlookNames : portfolio ? portfolioNames : names,
    (x) => x,
    outlook ? outlookSchema : portfolio ? portfolioSchema : schema,
  );
  assert(model.intercept === 0 && model.means.every((x) => x === 0));
  return { ...model, pairs: samples.length };
}
export function evaluate(model, input) {
  return vectors(input).map((v) =>
    predictPaired(
      model,
      v,
      position(input) ? outlookNames : input.portfolio ? portfolioNames : names,
      (x) => x,
      position(input)
        ? outlookSchema
        : input.portfolio
          ? portfolioSchema
          : schema,
    ),
  );
}
