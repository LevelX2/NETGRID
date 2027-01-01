export type CorpStartCreditCondition =
  | "always"
  | "source_fort_no_successful_run_last_runner_turn";
export type CorpStartCreditProfile = ReadonlyArray<{
  condition: CorpStartCreditCondition;
  credits: number;
}>;

/** Closed fixed-credit lifecycle family, shared by Engine facts and Planning.
 * Amounts remain requests; current eligibility and gains belong to the Engine. */
export function corpStartCreditProfile(engine: {
  readonly lifecycle?: {
    readonly start_of_corp_turn?: readonly {
      readonly condition?: { readonly kind: string };
      readonly effects: readonly {
        readonly kind: string;
        readonly recipient?: unknown;
        readonly visibility?: unknown;
        readonly amount?: unknown;
        readonly per?: unknown;
        readonly condition?: unknown;
      }[];
    }[];
  };
}): CorpStartCreditProfile | undefined {
  const starts = engine.lifecycle?.start_of_corp_turn;
  if (!starts?.length) return;
  const groups = new Map<CorpStartCreditCondition, number>();
  for (const start of starts) {
    const condition =
      start.condition === undefined ? "always" : start.condition.kind;
    if (
      (condition !== "always" &&
        condition !== "source_fort_no_successful_run_last_runner_turn") ||
      !start.effects.length
    )
      return;
    let credits = 0;
    for (const effect of start.effects) {
      if (
        effect.kind !== "gain_credits" ||
        effect.per !== undefined ||
        effect.condition !== undefined ||
        (effect.recipient !== "controller" && effect.recipient !== "corp") ||
        effect.visibility !== "public" ||
        typeof effect.amount !== "number" ||
        !Number.isSafeInteger(effect.amount) ||
        effect.amount <= 0
      )
        return;
      credits += effect.amount;
    }
    const sum = (groups.get(condition) ?? 0) + credits;
    if (!Number.isSafeInteger(sum))
      throw Error("corp_start_credit_profile_amount_invalid");
    groups.set(condition, sum);
  }
  return [...groups].map(([condition, credits]) => ({ condition, credits }));
}
