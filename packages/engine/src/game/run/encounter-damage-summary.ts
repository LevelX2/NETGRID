import type { DamageType } from "@netgrid/shared";

export type DamageSummary = {
  damageType: DamageType;
  amount: number;
  cardsTrashed: number;
  flatline: boolean;
  runnerGripBefore?: number;
  runnerGripAfter?: number;
  coreDamageAfter?: number;
  runnerMaxHandSizeAfter?: number;
};

/** Combine only the completed results furnished by an encounter caller. */
export function aggregateDamageSummaries(
  summaries: DamageSummary[],
): DamageSummary {
  return summaries.reduce<DamageSummary>(
    (aggregate, summary) => ({
      damageType: summary.damageType,
      amount: aggregate.amount + summary.amount,
      cardsTrashed: aggregate.cardsTrashed + summary.cardsTrashed,
      flatline: aggregate.flatline || summary.flatline,
      ...(aggregate.runnerGripBefore !== undefined
        ? { runnerGripBefore: aggregate.runnerGripBefore }
        : summary.runnerGripBefore !== undefined
          ? { runnerGripBefore: summary.runnerGripBefore }
          : {}),
      ...(summary.runnerGripAfter !== undefined
        ? { runnerGripAfter: summary.runnerGripAfter }
        : aggregate.runnerGripAfter !== undefined
          ? { runnerGripAfter: aggregate.runnerGripAfter }
          : {}),
      ...(summary.coreDamageAfter !== undefined
        ? { coreDamageAfter: summary.coreDamageAfter }
        : {}),
      ...(summary.runnerMaxHandSizeAfter !== undefined
        ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter }
        : {}),
    }),
    {
      damageType: summaries[0]?.damageType ?? "net",
      amount: 0,
      cardsTrashed: 0,
      flatline: false,
    },
  );
}
