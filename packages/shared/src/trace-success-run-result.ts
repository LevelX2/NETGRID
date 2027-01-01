import type { TraceSuccessEffect } from "./card-definitions";

type TraceRunResult = Readonly<{ endsRun: boolean; locksRuns: boolean }>;

const NO_RUN_RESULT: TraceRunResult = { endsRun: false, locksRuns: false };

/** Every trace effect states here what it does to the current run. The record
 * is exhaustive, so a new effect cannot be missed by the quotes that read it. */
const TRACE_RUN_RESULTS: Readonly<
  Record<TraceSuccessEffect["type"], TraceRunResult>
> = {
  add_tag: NO_RUN_RESULT,
  add_tags_and_lose_credits: NO_RUN_RESULT,
  net_damage: NO_RUN_RESULT,
  add_tags_by_trace_margin_over_runner_link: NO_RUN_RESULT,
  add_counter: NO_RUN_RESULT,
  add_tag_and_counter: NO_RUN_RESULT,
  end_run_and_run_lock: { endsRun: true, locksRuns: true },
  end_run_trash_program_and_run_lock: { endsRun: true, locksRuns: true },
  end_run_trash_hardware_and_unpreventable_meat_damage: {
    endsRun: true,
    locksRuns: false,
  },
  trash_runner_resource_and_add_tag: NO_RUN_RESULT,
  prevent_first_paid_break: NO_RUN_RESULT,
  none: NO_RUN_RESULT,
};

export function traceSuccessEndsRun(
  effect: TraceSuccessEffect | undefined,
): boolean {
  return effect !== undefined && TRACE_RUN_RESULTS[effect.type].endsRun;
}

/** The Runner may not start another run before paying for the lock. */
export function traceSuccessLocksRuns(
  effect: TraceSuccessEffect | undefined,
): boolean {
  return effect !== undefined && TRACE_RUN_RESULTS[effect.type].locksRuns;
}
