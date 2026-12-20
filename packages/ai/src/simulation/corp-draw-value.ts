import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import { linearExposurePrice, linearResources } from "./corp-linear-comparison";

type Resource = Extract<
  NonNullable<CorpStrategicInput["alternatives"][number]["firstClick"]>,
  { kind: "resource" }
>;

// This prices only an option to defend this project on the next ordinary
// click. Equal weight per remaining copy, one conditional attack at that site.
// No prediction of the actual top card, attack frequency or match winner.
export function protectionDrawValue(
  draw: Resource,
  credit: Resource | null,
  pointsNeeded: number,
) {
  const d = draw.protection;
  if (!d?.funding) return;
  const { funding, selectedRez, scoreReserve, remaining, projectPoints } = d;
  if (
    selectedRez === undefined ||
    projectPoints === undefined ||
    ![selectedRez, scoreReserve, remaining, projectPoints].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    !Number.isSafeInteger(pointsNeeded) ||
    pointsNeeded < 1
  )
    throw Error("corp_draw:invalid_budget");
  const b = draw.available;
  // The owner's selected rez bill and protected score cash are distinct.
  // Never add a waiting-window quote or a general savings goal to this bill.
  const target = scoreReserve + selectedRez;
  const overload = (size: number) => Math.max(0, size - draw.handLimit);
  const liquidity = (cash: number) =>
    linearResources(cash - target, 0, 0).liquidity;
  const receipt = credit?.effects.netCreditsAfterKnownAction;
  const hurdle =
    receipt == null
      ? null
      : liquidity(b.credits + receipt) -
        liquidity(b.credits) +
        linearResources(0, 0, overload(b.hand)).overload -
        linearResources(0, 0, overload(b.hand + 1)).overload;
  const exposure = linearExposurePrice(pointsNeeded) * projectPoints;
  const common = {
    basis: "uniform_copies_one_attack" as const,
    installed: d.installed,
    target,
    remaining,
    hurdle,
    exposure,
    marginWithoutUse: hurdle === null ? null : 0 - hurdle,
  };
  if (funding.status !== "sampled")
    return {
      ...common,
      status: funding.status,
      optionValue: funding.status === "no_time" ? 0 : null,
    };
  const counts = {
    met: 0,
    progress: 0,
    no_install: 0,
    short: 0,
    no_improvement: 0,
    open: 0,
  };
  const window = {
    installed: 0,
    projected: 0,
    no_click: 0,
    no_offer: 0,
    open: 0,
  };
  let immediate = 0;
  let considered = 0,
    reduced = 0,
    total = 0;
  for (const c of funding.cases) {
    if (
      !Number.isSafeInteger(c.copies) ||
      c.copies < 1 ||
      (considered += c.copies) > remaining ||
      !!c.use !== (c.status === "met" || c.status === "progress")
    )
      throw Error("corp_draw:copy_binding");
    counts[c.status] += c.copies;
    if (!c.use) continue;
    const u = c.use;
    if (
      !Object.hasOwn(window, u.agendaWindow) ||
      (u.agendaWindow !== "open" &&
        d.installed !== (u.agendaWindow === "installed")) ||
      !Number.isFinite(u.accessReduction) ||
      u.accessReduction <= 0 ||
      u.accessReduction > 1 ||
      ![u.installClicks, u.beforeCash, u.afterCash].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      u.installClicks > d.freeClicks ||
      u.afterCash < scoreReserve ||
      u.beforeCash !== b.credits - selectedRez
    )
      throw Error("corp_draw:inconsistent_route");
    // Install and rez are already reflected in afterCash. The option can
    // be declined when the immediate resource cost exceeds the protection.
    const before = linearResources(
      u.beforeCash - scoreReserve,
      d.freeClicks,
      overload(b.hand + 1),
    );
    const after = linearResources(
      u.afterCash - scoreReserve,
      d.freeClicks - u.installClicks,
      overload(b.hand),
    );
    const delta =
      after.clicks -
      before.clicks +
      after.liquidity -
      before.liquidity +
      after.overload -
      before.overload;
    reduced += c.copies * u.accessReduction;
    const contribution =
      c.copies * Math.max(0, exposure * u.accessReduction + delta);
    window[u.agendaWindow] += c.copies;
    total += contribution;
    if (u.agendaWindow === "installed") immediate += contribution;
  }
  if (remaining <= 0) throw Error("corp_draw:empty_inventory");
  const knownContribution = total / remaining;
  const optionValue = counts.open ? null : knownContribution;
  // A planned agenda in HQ might be reached, but installing it can change
  // the protection bill. Only an already present target has a priced window.
  const immediateValue =
    counts.open || window.open || window.projected
      ? null
      : immediate / remaining;
  return {
    ...common,
    status: "sampled" as const,
    counts,
    otherCards: remaining - considered,
    window,
    immediateValue,
    metShare: {
      lower: counts.met / remaining,
      upper: (counts.met + counts.open) / remaining,
    },
    knownAccessReduction: reduced / remaining,
    knownContribution,
    optionValue,
    margin:
      optionValue === null || hurdle === null ? null : optionValue - hurdle,
  };
}
