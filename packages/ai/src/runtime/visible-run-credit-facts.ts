/** An aggregate pressure signal. Payment paths consume the typed run budget. */
export function visibleRunnerRunCreditPool(
  rig: readonly {
    known: boolean;
    counterDisplays?: readonly {
      amount: number;
      creditPool?: { uses?: readonly string[]; reserved?: true };
    }[];
  }[],
): number {
  return rig.reduce((sum, card) => {
    if (card.known === false) return sum;
    return (
      sum +
      (card.counterDisplays ?? []).reduce((cardSum, display) => {
        if (display.creditPool?.reserved) return cardSum;
        const uses = display.creditPool?.uses ?? [];
        if (
          uses.includes("using_icebreaker_during_run") ||
          uses.includes("using_icebreaker_during_run_non_noisy") ||
          uses.includes("using_killer_during_run")
        ) {
          return cardSum + Math.max(0, Math.floor(display.amount));
        }
        return cardSum;
      }, 0)
    );
  }, 0);
}
