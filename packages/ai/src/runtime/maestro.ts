import {
  corpCompletionWindow,
  corpWindowExit,
} from "../plans/corp-turn-completion";
import { actionClickCost, actionCreditCost } from "./action-cost";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import type { CorpSearchMethod } from "../plans/corp-strategy-choice";
import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { AiDecisionInputWithDeckCapabilities as Input } from "./ai-decision-input-types";
import type { AiDecisionRuntimeOptions } from "./choose-ai-action";
import type { ForecastQuote, MaestroQuote } from "./maestro-forecast";
import { readPlanReview } from "./maestro-review";
import {
  prepareIceDestinationTrial,
  type IcePreview,
} from "../simulation/corp-ice-destination";
import { preparePlanCompetition } from "../simulation/corp-plan-competition";
import { projectedPlanReview } from "../simulation/corp-projected-plan-check";

// The H comparison from corp-linear-fort-dev07. Reactions, choices and
// committed lines keep their existing owners in the common TurnPlanner.
export const maestroPlanCompetition = Object.freeze({
  mode: "plan_competition",
  centralDefense: true,
  developmentDiscount: 0.5,
  hqHold: true,
  contestedInstall: true,
  earlyFort: true,
  scoreHorizon: true,
} as const);

export function isMaestroWindow(input: Input) {
  const view = input.playerView;
  return (
    input.side === "corp" &&
    view.side === "corp" &&
    view.activeSide === "corp" &&
    view.phase === "corp_action_phase" &&
    view.timingPoint === "corp_action.main" &&
    !view.pendingChoice
  );
}

// Simulations and workers use the same path handles. Only the issuer may
// match an option against native actions when projecting a certified path.
export function bindPlanForecast(input: Input, quote: ForecastQuote) {
  const handles = new WeakMap<CorpTurnOption["matches"], number>();
  function step(reply: ReturnType<MaestroQuote>): CorpTurnStep {
    if (reply.kind !== "step") throw Error("maestro:step_quote");
    const result = reply.value;
    if (!result.known) return result;
    return {
      ...result,
      continuations: result.continuations.map(({ handle, ...facts }) => {
        const matches: CorpTurnOption["matches"] = (action) => {
          if (action.type !== facts.type || action.source !== facts.source)
            return false;
          const check = quote({ kind: "matches", handle, action });
          if (check.kind !== "matches") throw Error("maestro:match_quote");
          return check.value;
        };
        handles.set(matches, handle);
        return {
          ...facts,
          matches,
          project: () => step(quote({ kind: "next", handle })),
        };
      }),
    };
  }
  const forecast: CorpTurnForecast = {
    version: input.playerView.stateVersion,
    wait() {
      const reply = quote({ kind: "wait" });
      if (reply.kind !== "wait") throw Error("maestro:wait_quote");
      return reply.value;
    },
    start: (head) => step(quote({ kind: "start", head })),
  };
  const review = (
    defenseVariants: boolean,
    discount?: number,
    developAgenda = false,
  ) =>
    projectedPlanReview(
      input,
      (head, path) =>
        readPlanReview(
          input,
          quote,
          head,
          path.map(({ matches }) => {
            const handle = handles.get(matches);
            if (handle === undefined) throw Error("maestro:foreign_path");
            return handle;
          }),
        ),
      defenseVariants,
      discount,
      developAgenda,
    );
  return { forecast, review };
}

export type MaestroTrial = "A" | "B" | "C" | "D";

export function maestroDecisionOptions(
  input: Input,
  quote: MaestroQuote,
  preview: IcePreview,
  trial: MaestroTrial = "A",
): AiDecisionRuntimeOptions {
  if (!isMaestroWindow(input)) throw Error("maestro:wrong_window");
  if (trial !== "A" && input.profileId !== "corp-maestro-v0.1-hard")
    throw Error("maestro:trial_profile");
  const { forecast, review } = bindPlanForecast(input, quote);
  const context = quote({ kind: "context" });
  if (
    context.kind !== "context" ||
    context.value.version !== forecast.version ||
    context.value.decisionId !== input.decisionId
  )
    throw Error("maestro:context_binding");
  const { strategy, order, competition } = prepareMaestroSearch(
    input,
    { forecast, review },
    preview,
    context.searchMethod,
    false,
    trial,
  );
  return {
    corpAgendaProbe: { strategy },
    ...(order ? { corpProtectionOrder: order } : {}),
    corpStrategyRequest: { ...context.value, ...competition },
  };
}

// A private comparison in the simulator must include the same direct
// heads and the same two-click ICE recommendation as the live worker.
export function prepareMaestroSearch(
  input: Input,
  { forecast, review }: ReturnType<typeof bindPlanForecast>,
  preview: IcePreview,
  searchMethod?: CorpSearchMethod,
  captureRezScenarios = false,
  trial: MaestroTrial = "A",
) {
  const strategy: CorpStrategyProbe = {
    independentActions: {
      legal: input.legalActions.map((action) => ({
        actionId: action.actionId,
        type: action.type,
        source: action.source,
        cost: {
          clicks: actionClickCost(action),
          credits: actionCreditCost(action),
        },
        ...(corpWindowExit(action) === "standard"
          ? { completion: corpCompletionWindow(input) }
          : {}),
        ...(typeof action.payload?.serverId === "string"
          ? { target: action.payload.serverId }
          : {}),
        ...(typeof action.payload?.placement === "string"
          ? { placement: action.payload.placement }
          : {}),
      })),
      reviews: [],
    },
  };
  const order =
    input.playerView.own.clicks === 2
      ? prepareIceDestinationTrial(input, forecast, preview)
      : undefined;
  return {
    strategy,
    order,
    competition: {
      ...(searchMethod !== undefined ? { searchMethod } : {}),
      independentActions: true as const,
      ...preparePlanCompetition(
        forecast,
        review(false, maestroPlanCompetition.developmentDiscount, true),
        maestroPlanCompetition,
        captureRezScenarios,
        trial,
      ),
    },
  };
}
