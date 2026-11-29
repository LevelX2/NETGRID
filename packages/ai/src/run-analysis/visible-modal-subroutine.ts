import type {
  VisibleEffectiveIceRunQuote,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";

type ModalProjection = VisibleEffectiveSubroutine & {
  analysisPrintedModeSource?: VisibleEffectiveSubroutine;
};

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
      const modes = subroutine.modes;
      if (
        !modes ||
        modes.length < 2 ||
        modes.some((mode) => mode.subroutine.type === "choose_mode")
      )
        throw Error("visible_modal_subroutine_missing_closed_modes");
      let adverse: VisibleEffectiveSubroutine;
      if (
        modes.every(
          (mode) => mode.subroutine.type === "end_the_run_unless_runner_pays",
        )
      ) {
        if (
          modes.some(
            (mode) =>
              !Number.isSafeInteger(mode.subroutine.amount) ||
              mode.subroutine.amount! <= 0,
          )
        )
          throw Error("visible_modal_subroutine_invalid_fee");
        adverse = modes
          .slice()
          .sort(
            (left, right) => right.subroutine.amount! - left.subroutine.amount!,
          )[0]!.subroutine;
      } else {
        const trace = modes.filter(
          (mode) => mode.subroutine.type === "initiate_trace",
        );
        const loss = modes.filter(
          (mode) => mode.subroutine.type === "runner_lose_credits",
        );
        if (
          trace.length !== 1 ||
          loss.length !== 1 ||
          modes.length !== 2 ||
          trace[0]!.subroutine.traceSuccessEffect?.type !==
            "add_tags_and_lose_credits"
        )
          throw Error("visible_modal_subroutine_unmodeled_family");
        adverse = trace[0]!.subroutine;
      }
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
