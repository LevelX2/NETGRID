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
export function vectors(input) {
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
    assert(
      out.length === names.length && out.every(Number.isFinite),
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
  const model = fitPaired(rows, names, (x) => x, schema);
  assert(model.intercept === 0 && model.means.every((x) => x === 0));
  return { ...model, pairs: samples.length };
}
export function evaluate(model, input) {
  return vectors(input).map((v) =>
    predictPaired(model, v, names, (x) => x, schema),
  );
}
