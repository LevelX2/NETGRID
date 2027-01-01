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
  const { corpCredits, installRezOnlyCredits, clicks } = c.position;
  const general = corpCredits - installRezOnlyCredits;
  const f = o.funding;
  const sale = o.liquidation;
  const effect = o.economyEffect;
  // A funding order still identifies the intended use. The balance is
  // unavailable until the Engine resolves how much the Corp keeps.
  if (
    effect?.kind === "diversion" ||
    (effect?.kind === "receipt" && effect.timing === "allocation_choice")
  )
    return null;
  const immediate =
    effect?.kind === "receipt" &&
    effect.timing === "immediate" &&
    !effect.cardsDrawn &&
    effect.net > 0
      ? effect.net
      : undefined;
  const gain = f?.gain ?? immediate;
  if (gain === undefined && !sale) return null;
  const available =
    gain !== undefined ? corpCredits + gain : sale!.creditsAfterSale;
  const left =
    gain !== undefined ? clicks - o.immediate.clicks : sale!.clicksAfterSale;
  const reserve = c.intent.reserve;
  const shortage =
    reserve.kind === "credits" ? Math.max(0, reserve.required - general) : 0;
  const purpose = (x: Offer) => {
    const order = x.funding;
    if (
      !order ||
      order.target === null ||
      order.target <=
        (order.kind === "prepare_operation" ? general : corpCredits)
    )
      return;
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
  const successor = gain !== undefined ? o.forecast.steps[1] : undefined;
  const flexible =
    successor?.use === "install_card" || successor?.use === "rez_card";
  const opening = flexible ? corpCredits : general;
  const enables = !!(
    gain !== undefined &&
    successor &&
    successor.provider !== "economy" &&
    successor.credits > opening &&
    opening + gain >= successor.credits &&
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
            return p &&
              p.target <=
                available -
                  (p.role === "prepare_operation"
                    ? installRezOnlyCredits
                    : 0) &&
              p.clicks <= left
              ? [p]
              : [];
          })
          .sort((a, b) => a.target - b.target || a.clicks - b.clicks)[0]
      : undefined;
  const bound = milestone ?? possible;
  const target = bound?.target ?? (enables ? successor!.credits : null);
  const requiredClicks = bound?.clicks ?? (enables ? successor!.clicks : null);
  const before = bound
    ? bound.role === "prepare_operation"
      ? general
      : corpCredits
    : opening;
  const budget = available === null ? null : available - (corpCredits - before);
  const shortfall =
    target === null || budget === null ? null : Math.max(0, target - budget);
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
    reserveGain: gain !== undefined ? Math.min(shortage, gain) : 0,
    surplus:
      gain !== undefined &&
      !bound &&
      !enables &&
      !shortage &&
      !o.forecast.steps.slice(1).some((s) => s.provider !== "economy"),
  };
}
