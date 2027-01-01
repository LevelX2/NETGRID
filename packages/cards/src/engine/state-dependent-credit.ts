import type {
  CreditGainCount,
  GainCreditsEffectImplementation,
} from "./definition-effect-contracts";

/** A printed rate paid once per counted public unit. */
export type CountedCreditEffect = GainCreditsEffectImplementation & {
  condition?: undefined;
  per: CreditGainCount;
};

export type StateDependentCreditEffect =
  | CountedCreditEffect
  | ConditionalCreditEffect;

type ConditionalCreditEffect = GainCreditsEffectImplementation & {
  per?: undefined;
  condition:
    | {
        kind: "controller_credits_at_most";
        maximumCredits: number;
        amountIfMet: number;
      }
    | {
        kind: "controller_has_installed_unrezzed_ice";
        amountIfMet: number;
      };
};

const COUNTED_UNITS: Record<CreditGainCount["of"], true> = {
  installed_runner_resources: true,
  source_advancement_counters: true,
  runner_runs_this_turn: true,
  corp_ice_rezzed_this_turn: true,
  rezzed_corp_root_cards: true,
  corp_agenda_points_scored_last_turn: true,
  stolen_agenda_advancement_last_runner_turn: true,
};

const nonnegativeInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function isCreditGainCount(value: unknown): value is CreditGainCount {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const per = value as Record<string, unknown>;
  const subtyped = per.of === "installed_runner_resources";
  return (
    typeof per.of === "string" &&
    Object.hasOwn(COUNTED_UNITS, per.of) &&
    Object.keys(per).every(
      (key) => key === "of" || (subtyped && key === "subtype"),
    ) &&
    (!subtyped ||
      (typeof per.subtype === "string" &&
        /^[a-z][a-z0-9_]*$/u.test(per.subtype)))
  );
}

/** The counted effect, optionally only for one kind of unit. */
export function countedCreditEffect(
  value: unknown,
  of?: CreditGainCount["of"],
): CountedCreditEffect | undefined {
  const effect = stateDependentCreditEffect(value);
  return effect?.per !== undefined && (of === undefined || effect.per.of === of)
    ? (effect as CountedCreditEffect)
    : undefined;
}

/** A scored agenda's own gain may be paid per agenda point after scoring. */
export function assertScoredCreditGainCount(value: unknown): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const effect = value as Record<string, unknown>;
  if (effect.kind !== "gain_credits_on_score" || effect.per === undefined)
    return;
  const per = effect.per as Record<string, unknown> | null;
  if (
    per?.of !== "corp_score_area_agenda_points" ||
    Object.keys(per).length !== 1 ||
    !nonnegativeInteger(effect.amount)
  )
    throw Error("unsupported_scored_credit_gain_count");
}

/** Recognize and validate the printed formula, without deriving a live amount. */
export function stateDependentCreditEffect(
  value: unknown,
): StateDependentCreditEffect | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const effect = value as Record<string, unknown>;
  const condition = effect.condition as Record<string, unknown> | undefined;
  if (effect.kind === "gain_credits" && effect.per !== undefined) {
    if (
      condition !== undefined ||
      Object.keys(effect).some(
        (key) =>
          !["kind", "recipient", "amount", "per", "visibility"].includes(key),
      ) ||
      effect.recipient !== "controller" ||
      effect.visibility !== "public" ||
      !nonnegativeInteger(effect.amount) ||
      !isCreditGainCount(effect.per)
    )
      throw Error("unsupported_counted_credit_effect");
    return value as CountedCreditEffect;
  }
  if (
    effect.kind === "gain_credits" &&
    effect.condition !== undefined &&
    (!condition ||
      ![
        "controller_credits_at_most",
        "controller_completed_normal_maintenance",
        "controller_has_installed_unrezzed_ice",
      ].includes(String(condition.kind)))
  )
    throw Error("unsupported_credit_gain_condition");
  const threshold =
    effect.kind === "gain_credits" &&
    condition?.kind === "controller_credits_at_most";
  const unrezzedIceAlternative =
    effect.kind === "gain_credits" &&
    condition?.kind === "controller_has_installed_unrezzed_ice" &&
    Object.hasOwn(condition, "amountIfMet");
  if (!threshold && !unrezzedIceAlternative) return;
  const keys = ["kind", "recipient", "amount", "condition", "visibility"];
  if (
    Object.keys(effect).some((key) => !keys.includes(key)) ||
    !["controller", "runner", "corp"].includes(String(effect.recipient)) ||
    effect.visibility !== "public" ||
    !nonnegativeInteger(effect.amount) ||
    (threshold
      ? !nonnegativeInteger(condition!.maximumCredits) ||
        !nonnegativeInteger(condition!.amountIfMet) ||
        Object.keys(condition!).some(
          (key) => !["kind", "maximumCredits", "amountIfMet"].includes(key),
        )
      : !nonnegativeInteger(condition!.amountIfMet) ||
        effect.recipient !== "controller" ||
        Object.keys(condition!).some(
          (key) => !["kind", "amountIfMet"].includes(key),
        ))
  )
    throw Error("unsupported_state_dependent_credit_effect");
  return value as ConditionalCreditEffect;
}
