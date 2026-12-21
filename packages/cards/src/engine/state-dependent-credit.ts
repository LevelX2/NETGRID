import type { GainCreditsEffectImplementation } from "./definition-effect-contracts";

export type StateDependentCreditEffect = GainCreditsEffectImplementation & {
  condition:
    | {
        kind: "controller_credits_at_most";
        maximumCredits: number;
        amountIfMet: number;
      }
    | {
        kind: "controller_has_installed_unrezzed_ice";
        amountIfMet: number;
      }
    | {
        kind: "per_installed_runner_resource_subtype";
        subtype: string;
      };
};

const nonnegativeInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Recognize and validate the printed formula, without deriving a live amount. */
export function stateDependentCreditEffect(
  value: unknown,
): StateDependentCreditEffect | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const effect = value as Record<string, unknown>;
  const condition = effect.condition as Record<string, unknown> | undefined;
  if (
    effect.kind === "gain_credits" &&
    effect.condition !== undefined &&
    (!condition ||
      ![
        "controller_credits_at_most",
        "per_installed_runner_resource_subtype",
        "controller_completed_normal_maintenance",
        "controller_has_installed_unrezzed_ice",
      ].includes(String(condition.kind)))
  )
    throw Error("unsupported_credit_gain_condition");
  const threshold =
    effect.kind === "gain_credits" &&
    condition?.kind === "controller_credits_at_most";
  const installed =
    effect.kind === "gain_credits" &&
    condition?.kind === "per_installed_runner_resource_subtype";
  const unrezzedIceAlternative =
    effect.kind === "gain_credits" &&
    condition?.kind === "controller_has_installed_unrezzed_ice" &&
    Object.hasOwn(condition, "amountIfMet");
  if (!threshold && !installed && !unrezzedIceAlternative) return;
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
      : unrezzedIceAlternative
        ? !nonnegativeInteger(condition!.amountIfMet) ||
          effect.recipient !== "controller" ||
          Object.keys(condition!).some(
            (key) => !["kind", "amountIfMet"].includes(key),
          )
        : effect.recipient !== "controller" ||
          typeof condition!.subtype !== "string" ||
          !/^[a-z][a-z0-9_]*$/u.test(condition!.subtype) ||
          Object.keys(condition!).some(
            (key) => !["kind", "subtype"].includes(key),
          ))
  )
    throw Error("unsupported_state_dependent_credit_effect");
  return value as StateDependentCreditEffect;
}
