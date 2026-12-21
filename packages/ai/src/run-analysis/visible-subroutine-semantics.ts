import type { VisibleEffectiveSubroutine } from "@netgrid/shared";

export function isVisibleDirectDamageSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  const type = subroutine.type.toLowerCase();
  const damageTypeValue = (subroutine as { damageType?: unknown }).damageType;
  return (
    type === "brain_damage" ||
    type === "core_damage" ||
    type === "do_brain_damage" ||
    type === "do_core_damage" ||
    type === "do_damage" ||
    typeof damageTypeValue === "string"
  );
}

export function visibleDirectDamageAmount(
  subroutine: VisibleEffectiveSubroutine,
): number {
  return isVisibleDirectDamageSubroutine(subroutine) &&
    subroutine.type !== "set_next_encounter_unless_fully_break_damage"
    ? Math.max(0, Math.floor(subroutine.amount ?? 1))
    : 0;
}

export function isVisibleHardEndRunSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return (
    (subroutine.type === "end_the_run_if_runner_icebreaker_counter" &&
      subroutine.runnerIcebreakerCounterConditionMet === true) ||
    (subroutine.type === "end_the_run_if_last_passage_resolved" &&
      subroutine.lastPassageCondition?.status === "met") ||
    (subroutine.type === "do_damage" &&
      subroutine.endRunAfterDamage === true) ||
    (subroutine.type === "roll_below_runner_icebreaker_counter_to_end_run" &&
      subroutine.randomEndRunSuccesses === 6) ||
    subroutine.type === "end_the_run" ||
    subroutine.type === "end_the_run_and_trash_source_at_end_of_turn"
  );
}

/** Holds when the Corp can stop access to the intended fort if this
 * optional routine is left unbroken. Does not predict the Corp's choice. */
export function visibleCorpPaidRunSubroutineCanResolve(
  subroutine: VisibleEffectiveSubroutine,
  availableCorpCredits: number | undefined,
): boolean {
  const amount = subroutine.amount;
  return (
    (subroutine.type === "corp_pay_to_end_run" ||
      subroutine.type === "corp_pay_to_redirect_or_jack_out") &&
    typeof amount === "number" &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    (availableCorpCredits === undefined || availableCorpCredits >= amount)
  );
}

export function isVisiblePayEndRunSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return subroutine.type === "end_the_run_unless_runner_pays";
}

export function isVisibleSecretSpendCompareSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return (
    subroutine.type ===
    "secret_spend_compare_end_run_unless_corp_spent_at_least_runner"
  );
}

export function isVisibleRunnerCreditLossSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return subroutine.type === "runner_lose_credits";
}

export function visibleRunnerCreditLossAmount(
  subroutine: VisibleEffectiveSubroutine,
): number {
  const amount = subroutine.amount;
  if (
    !isVisibleRunnerCreditLossSubroutine(subroutine) ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  )
    throw new Error("Current Engine credit-loss amount is unavailable.", {
      cause: {
        code: "runner_credit_loss_quote_amount_unavailable",
        owner: "ai.run-analysis.visibleRunnerCreditLossAmount",
      },
    });
  return amount;
}

export function isVisibleTrashUnlessRunnerPaysSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return subroutine.type === "trash_installed_program_unless_runner_pays";
}

/** Every legal Corp bid is at least zero, so a Runner bid of zero preserves access. */
export const ACCESS_PRESERVING_SECRET_COMPARE_BID = 0;
