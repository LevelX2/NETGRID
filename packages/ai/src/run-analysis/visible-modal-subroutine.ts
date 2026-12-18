import type {
  VisibleEffectiveIceRunQuote,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";

type ModalProjection = VisibleEffectiveSubroutine & {
  analysisPrintedModeSource?: VisibleEffectiveSubroutine;
};

type PrintedMode = NonNullable<VisibleEffectiveSubroutine["modes"]>[number];
export type VisiblePrintedModeFamily = Readonly<{
  family:
    | "pay_or_end_run"
    | "credit_loss_or_trace"
    | "action_loss_or_end_run"
    | "credit_loss_or_end_run";
  printed: VisibleEffectiveSubroutine;
  normal: PrintedMode;
  overload: PrintedMode;
}>;

/** Closed mechanical facts, shared by both owners; never a recommended mode. */
export function readVisiblePrintedModeFamily(
  printed: VisibleEffectiveSubroutine,
): VisiblePrintedModeFamily | undefined {
  const modes = printed.modes;
  if (
    printed.type !== "choose_mode" ||
    !modes ||
    modes.length !== 2 ||
    new Set(modes.map((mode) => mode.id)).size !== modes.length ||
    modes.some(
      (mode) =>
        !mode.id ||
        !mode.subroutine.id ||
        (mode.costs.length !== 0 &&
          (mode.costs.length !== 1 ||
            mode.costs[0]?.kind !== "enter_maintenance" ||
            mode.costs[0]?.amount !== 1)),
    )
  )
    return undefined;
  const ordinary = modes.filter((mode) => mode.costs.length === 0);
  const shutdown = modes.filter((mode) => mode.costs.length === 1);
  if (ordinary.length !== 1 || shutdown.length !== 1) return undefined;
  const normal = ordinary[0]!,
    overload = shutdown[0]!;
  const positive = (amount: number | undefined): boolean =>
    Number.isSafeInteger(amount) && amount! > 0;
  if (
    normal.subroutine.type === "end_the_run_unless_runner_pays" &&
    overload.subroutine.type === "end_the_run_unless_runner_pays" &&
    positive(normal.subroutine.amount) &&
    positive(overload.subroutine.amount)
  )
    return { family: "pay_or_end_run", printed, normal, overload };
  if (
    normal.subroutine.type === "runner_lose_actions" &&
    positive(normal.subroutine.amount) &&
    overload.subroutine.type === "end_the_run"
  )
    return { family: "action_loss_or_end_run", printed, normal, overload };
  if (
    normal.subroutine.type === "runner_lose_credits" &&
    positive(normal.subroutine.amount) &&
    overload.subroutine.type === "end_the_run"
  )
    return { family: "credit_loss_or_end_run", printed, normal, overload };
  const effect = overload.subroutine.traceSuccessEffect;
  if (
    normal.subroutine.type === "runner_lose_credits" &&
    positive(normal.subroutine.amount) &&
    overload.subroutine.type === "initiate_trace" &&
    Number.isSafeInteger(overload.subroutine.traceLimit) &&
    overload.subroutine.traceLimit! >= 0 &&
    effect?.type === "add_tags_and_lose_credits" &&
    positive(effect.tagAmount) &&
    positive(effect.creditAmount)
  )
    return { family: "credit_loss_or_trace", printed, normal, overload };
  return undefined;
}

/** One conservative encounter envelope, never simultaneous mode effects. The
 * original printed identity is retained for all Engine breaker quotes. This
 * is conditional analysis; only the Corp's actual Choice commits a mode. */
export function projectVisibleModalSubroutines(
  quote: VisibleEffectiveIceRunQuote,
): VisibleEffectiveIceRunQuote {
  if (
    !quote.subroutines.some((subroutine) => subroutine.type === "choose_mode")
  )
    return quote;
  return {
    ...quote,
    subroutines: quote.subroutines.map((subroutine): ModalProjection => {
      if (subroutine.type !== "choose_mode") return subroutine;
      const family = readVisiblePrintedModeFamily(subroutine);
      if (!family) throw Error("visible_modal_subroutine_unmodeled_family");
      const adverse =
        family.family === "pay_or_end_run"
          ? family.normal.subroutine.amount! >
            family.overload.subroutine.amount!
            ? family.normal.subroutine
            : family.overload.subroutine
          : family.overload.subroutine;
      return {
        ...adverse,
        id: subroutine.id,
        ...(subroutine.breakTags ? { breakTags: subroutine.breakTags } : {}),
        analysisPrintedModeSource: subroutine,
      };
    }),
  };
}

export function printedModeBreakIdentity(
  subroutine: VisibleEffectiveSubroutine,
): VisibleEffectiveSubroutine {
  return (
    (subroutine as ModalProjection).analysisPrintedModeSource ?? subroutine
  );
}
export function isConditionalModalProjection(
  subroutine: VisibleEffectiveSubroutine,
): boolean {
  return (
    (subroutine as ModalProjection).analysisPrintedModeSource !== undefined
  );
}
