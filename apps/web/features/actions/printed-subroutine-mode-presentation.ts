import type {
  VisibleChoiceOption,
  VisibleChoiceRequest,
} from "../../lib/presented-player-view";
import {
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";

type ModePresentation = NonNullable<
  VisibleChoiceOption["subroutineModePresentation"]
>;

function modePresentation(option: VisibleChoiceOption): ModePresentation {
  const presentation = option.subroutineModePresentation;
  if (
    !presentation ||
    !Number.isSafeInteger(presentation.subroutineIndex) ||
    presentation.subroutineIndex < 0
  )
    throw new Error("printed_subroutine_mode_presentation_missing");
  return presentation;
}

export function printedSubroutineModeNumber(
  choice: VisibleChoiceRequest,
): number {
  const first = choice.options[0];
  if (!first) throw new Error("printed_subroutine_mode_presentation_empty");
  const index = modePresentation(first).subroutineIndex;
  if (
    choice.options.some(
      (option) => modePresentation(option).subroutineIndex !== index,
    )
  )
    throw new Error("printed_subroutine_mode_presentation_index_mismatch");
  return index + 1;
}

function requiredAmount(value: number | undefined, field: string): number {
  if (value === undefined || !Number.isSafeInteger(value) || value < 0)
    throw new Error(`printed_subroutine_mode_presentation_invalid_${field}`);
  return value;
}

function effectTooltip(
  subroutine: ModePresentation["subroutine"],
  locale: string,
): string {
  const creditValues = (value: number | undefined) => {
    const amount = requiredAmount(value, "credit_amount");
    return {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
    };
  };
  switch (subroutine.type) {
    case "runner_lose_credits":
      return actionPresentationText(
        locale,
        "choicePrintedRunnerLosesCredits",
        creditValues(subroutine.amount),
      );
    case "runner_lose_actions": {
      const amount = requiredAmount(subroutine.amount, "action_amount");
      return actionPresentationText(locale, "choicePrintedRunnerLosesActions", {
        amount,
        actions: actionPresentationNoun(locale, "action", amount),
      });
    }
    case "end_the_run":
      return actionPresentationText(locale, "choicePrintedEndRun");
    case "end_the_run_unless_runner_pays":
      return actionPresentationText(
        locale,
        "choicePrintedEndRunUnlessRunnerPays",
        creditValues(subroutine.amount),
      );
    case "initiate_trace": {
      const effect = subroutine.traceSuccessEffect;
      if (effect?.type !== "add_tags_and_lose_credits")
        throw new Error(
          "printed_subroutine_mode_presentation_trace_unsupported",
        );
      const tags = requiredAmount(effect.tagAmount, "tag_amount");
      return actionPresentationText(
        locale,
        "choicePrintedTraceTagsAndCreditLoss",
        {
          trace: requiredAmount(subroutine.traceLimit, "trace_limit"),
          tags,
          tagNoun: actionPresentationNoun(locale, "tag", tags),
          ...creditValues(effect.creditAmount),
        },
      );
    }
    default:
      throw new Error(
        `printed_subroutine_mode_presentation_effect_unsupported:${subroutine.type}`,
      );
  }
}

export function printedSubroutineModeOptionPresentation(
  choice: VisibleChoiceRequest,
  option: VisibleChoiceOption,
  locale: string,
): { tooltip: string; overload: boolean } | undefined {
  if (choice.presentationKey !== "printed_subroutine_mode") return undefined;
  const mode = modePresentation(option);
  if (
    mode.costs.length > 1 ||
    mode.costs.some(
      (cost) => cost.kind !== "enter_maintenance" || cost.amount !== 1,
    )
  )
    throw new Error("printed_subroutine_mode_presentation_cost_unsupported");
  const overload = mode.costs.length === 1;
  const effect = effectTooltip(mode.subroutine, locale);
  return {
    overload,
    tooltip: overload
      ? `${actionPresentationText(locale, "choicePrintedOverloadCost")} ${effect}`
      : effect,
  };
}
