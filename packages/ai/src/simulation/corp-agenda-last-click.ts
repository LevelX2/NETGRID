import { compareExactProbabilities } from "../runtime/corp-score-protection-assessment";
import type { DrawOptions } from "./corp-draw-linear";
import type { DrawProject } from "./corp-draw-runner-window";
import type { FundingPath } from "./corp-funding-paths";

type Receipt = FundingPath["steps"][number];
export type FundingRoute = DrawOptions[number] &
  Pick<FundingPath, "protection" | "canHold"> & { steps: Receipt[] | null };

// A local quote may spend the very credits used to defend R&D in this row.
// Require the bound fort to meet the threshold in this allocation, too.
export function protectedInTime(
  { price, protection }: Pick<FundingRoute, "price" | "protection">,
  maximum: DrawProject["maximum"],
) {
  if (price.status !== "known") return null;
  if (price.at !== "fort" || price.kind === "none") return false;
  if (protection?.status !== "known" || !price.targetAccess) return null;
  const cmp = compareExactProbabilities(price.targetAccess, maximum);
  return cmp === undefined ? null : protection.funded && cmp <= 0;
}

// A prefix and its children share the exact install receipt. Keep indices
// into the report, never a distribution over moves or competing rez sets.
export function agendaLastClick(
  options: FundingRoute[],
  maximum: DrawProject["maximum"],
) {
  type Group = { installation: number[]; followUps: number[] };
  const groups = new Map<Receipt, Group>();
  options.forEach(({ steps }, i) => {
    if (!steps) return;
    const install = steps.find(
      (s) => s.kind === "agenda" && s.clicksLeft === 1,
    );
    if (!install) return;
    let group = groups.get(install);
    if (!group) {
      group = { installation: [], followUps: [] };
      groups.set(install, group);
    }
    // A failed continuation is reported on the last known prefix and
    // keeps the comparison open even when no further receipt was issued.
    if (steps.at(-1) === install) group.installation.push(i);
    else group.followUps.push(i);
  });
  return [...groups.values()].map(({ installation, followUps }) => {
    const protectedRow = (i: number) => protectedInTime(options[i]!, maximum);
    const before = installation.map(protectedRow);
    const after = followUps.map(protectedRow);
    const protectedAfter = followUps.filter((_, i) => after[i]);
    const status =
      before.includes(null) || after.includes(null)
        ? ("open" as const)
        : before.includes(true)
          ? ("already_protected" as const)
          : protectedAfter.length
            ? ("can_protect" as const)
            : ("unprotected" as const);
    return {
      installation,
      followUps,
      status,
      protectedAfter,
      withoutWinningAccess: protectedAfter.filter((i) => {
        const { price } = options[i]!;
        return price.status === "known" && !price.attack.terminal;
      }),
      withoutExposedPoints: protectedAfter.filter((i) => {
        const { price } = options[i]!;
        return price.status === "known" && price.attack.maximum === 0;
      }),
    };
  });
}
