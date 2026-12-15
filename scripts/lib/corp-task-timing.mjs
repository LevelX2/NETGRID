// The quoted route must pay for its ICE, agenda, advances and reserves.
// A timely route does not guarantee a score after the Runner's response.
export function scoreSlack(o) {
  const a = o.score,
    t = a?.timing,
    p = o.protection,
    after = a?.afterDefense;
  if (
    o.role !== "score" ||
    !t ||
    !after ||
    !p?.funded ||
    !p.protectsScore ||
    p.access.numerator !== 0 ||
    p.access.denominator <= 0 ||
    a.credits === null ||
    a.advances !== t.advancesRequired ||
    a.fundingGap !== 0 ||
    after.credits < t.agendaCredits + Math.max(p.requiredCredits, a.credits)
  )
    return null;
  const need = Math.max(0, t.advancesRequired - t.guaranteedNext);
  const now = after.clicks - t.agendaClicks - p.requiredClicks;
  if (Math.min(now, t.maximumNow) < need) return null;
  return now - need;
}

export function displacesScore(x, o) {
  const { position: p } = x.context;
  if (
    o.role === "score" ||
    o.immediate.clicks <= 0 ||
    o.forecast.steps.slice(1).some((s) => s.role === "score") ||
    o.forecast.remainingClicks.maximum > p.clicks - o.immediate.clicks
  )
    return false;
  return x.alternatives.some((other) => {
    const slack = scoreSlack(other);
    return (
      slack !== null &&
      other.score.afterDefense.clicks === p.clicks - other.immediate.clicks &&
      slack < o.immediate.clicks
    );
  });
}

// Keep the original deterministic control reproducible. In the new trial
// charge one missed opportunity even when another run is still possible.
export function taskRule(explain) {
  return (x) =>
    explain(x).map(({ value, components }, i) =>
      components.opportunity === 0 && displacesScore(x, x.alternatives[i])
        ? value - 12
        : value,
    );
}
