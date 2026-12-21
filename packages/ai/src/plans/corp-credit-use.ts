import type {
  CorpStrategicContext,
  CorpStrategicOffer,
  Frozen,
} from "./corp-strategic-offers";
type Offer = Frozen<CorpStrategicOffer>;

// Only the first paid follow-up is attributed to this receipt. Later
// earnings, re-used balances and unrelated plans cannot prove causality.
export function creditUse(
  c: Frozen<CorpStrategicContext>,
  o: Offer,
  offers: readonly Offer[],
) {
  const { corpCredits: before, clicks } = c.position;
  const f = o.funding;
  const sale = o.liquidation;
  if (!f && !sale) return null;
  const available = f ? f.balance : sale!.creditsAfterSale;
  const left = f ? clicks - o.immediate.clicks : sale!.clicksAfterSale;
  const reserve = c.intent.reserve;
  const shortage =
    reserve.kind === "credits" ? Math.max(0, reserve.required - before) : 0;
  const purpose = (x: Offer) => {
    const order = x.funding;
    if (!order || order.target === null || order.target <= before) return;
    if (
      order.kind !== "score" &&
      order.kind !== "defense" &&
      order.kind !== "prepare_operation"
    )
      return;
    return {
      role: order.kind,
      target: order.target,
      clicks: Math.max(
        x.forecast.reserve?.requiredClicks ?? 0,
        order.kind === "prepare_operation"
          ? 1
          : order.kind === "score"
            ? (x.score?.advances ?? 0)
            : x.defense?.phase === "install_ice"
              ? 1
              : 0,
      ),
    };
  };
  const milestone = purpose(o);
  const successor = f ? o.forecast.steps[1] : undefined;
  const enables = !!(
    f &&
    successor &&
    successor.provider !== "economy" &&
    successor.credits > before &&
    f.balance >= successor.credits &&
    left !== null &&
    left >= successor.clicks
  );
  // A conditional sale can be weighed against an identified requirement.
  // This never issues an order, promises an income or changes the ledger.
  const possible =
    sale && sale.protectedSales > 0 && available !== null && left !== null
      ? offers
          .flatMap((x) => {
            const p = purpose(x);
            return p && p.target <= available && p.clicks <= left ? [p] : [];
          })
          .sort((a, b) => a.target - b.target || a.clicks - b.clicks)[0]
      : undefined;
  const bound = milestone ?? possible;
  const target = bound?.target ?? (enables ? successor!.credits : null);
  const requiredClicks = bound?.clicks ?? (enables ? successor!.clicks : null);
  const shortfall =
    target === null || available === null
      ? null
      : Math.max(0, target - available);
  const onTime =
    left !== null && requiredClicks !== null && left >= requiredClicks;
  return {
    beneficiary: bound?.role ?? (enables ? successor!.role : null),
    missingBefore: target === null ? null : target - before,
    shortfall,
    requiredClicks,
    clicksLeft: left,
    enables,
    onTime,
    closes: shortfall === 0 && onTime,
    reserveGain: f ? Math.min(shortage, f.gain) : 0,
    surplus:
      !!f &&
      !bound &&
      !enables &&
      !shortage &&
      !o.forecast.steps.slice(1).some((s) => s.provider !== "economy"),
  };
}
