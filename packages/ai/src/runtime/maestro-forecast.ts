import {
  createCorpTurnForecast,
  quoteCorpPunishRoute,
  type CorpTurnForecast,
  type CorpTurnOption,
  type CorpTurnStep,
} from "@netgrid/engine";
import type { DeckSnapshot } from "@netgrid/decks";
import type { CorpSearchMethod } from "../plans/corp-strategy-choice";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { hasPunishSource } from "../corp/punish/punish-outlook";
import { withDecisionLocalCorpPunishRouteQuotes } from "../corp/punish/punish-route-quote-input";
import { reviewPrefix } from "./maestro-review-prefix";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput, buildCorpReview } from "./ai-decision-input";
import type { AiDecisionInputWithDeckCapabilities as Input } from "./ai-decision-input-types";
import { corpStrategyContext } from "../plans/corp-strategy-context";
import { prepareBoundCorpDeck } from "../simulation/corp-deck-preparation";
import { corpOfferDeck } from "../simulation/corp-offer-deck";
import { projectCorpPosition } from "../simulation/corp-position-features";

type Known = Extract<CorpTurnStep, { known: true }>;
type Step =
  | Extract<CorpTurnStep, { known: false }>
  | (Omit<Known, "continuations"> & {
      continuations: (Omit<CorpTurnOption, "matches" | "project"> & {
        handle: number;
      })[];
    });

type Request =
  | { kind: "context" }
  | { kind: "wait" }
  | { kind: "start"; head: string }
  | { kind: "next"; handle: number }
  | { kind: "matches"; handle: number; action: LegalAction }
  | { kind: "risk"; prefix: string; version: number; actionId: string }
  | { kind: "position"; head: string; path: number[] };

type Reply =
  | {
      kind: "context";
      value: ReturnType<typeof corpStrategyContext>;
      searchMethod?: CorpSearchMethod;
    }
  | { kind: "wait"; value: ReturnType<CorpTurnForecast["wait"]> }
  | { kind: "step"; value: Step }
  | { kind: "matches"; value: boolean }
  | { kind: "risk"; prefix: string; value: string }
  | {
      kind: "position";
      value: Omit<Input, "planningStateIdentity">;
      prefix: string;
      pending: string[];
    };

export type MaestroQuote = (request: Request) => Reply;
export type ForecastQuote = (
  request: Exclude<Request, { kind: "context" }>,
) => Reply;

// Server side of a single decision. Keep native projections, match functions
// and authoritative state here. Only known steps can unlock a plan review.
export function createMaestroQuote(
  state: GameState,
  input: Input,
  deck: DeckSnapshot,
  searchMethod?: CorpSearchMethod,
): MaestroQuote {
  const forecast = createForecastQuote(state, input, deck, true);
  return (request) => {
    if (request.kind !== "context") return forecast(request);
    if (state.stateVersion !== input.playerView.stateVersion)
      throw Error("maestro:stale");
    const preparation = prepareBoundCorpDeck(deck);
    return {
      kind: "context",
      ...(searchMethod !== undefined ? { searchMethod } : {}),
      value: corpStrategyContext(
        input,
        preparation,
        corpOfferDeck(preparation),
        projectCorpPosition(input),
      ),
    };
  };
}

export function createForecastQuote(
  state: GameState,
  input: Input,
  deck: AiDeckStrategyDeckSnapshot,
  includeIncome: boolean,
): ForecastQuote {
  if (
    input.side !== "corp" ||
    input.playerView.side !== "corp" ||
    state.matchId !== input.matchId ||
    state.stateVersion !== input.playerView.stateVersion ||
    !input.ownDeckSnapshot ||
    input.ownDeckSnapshot.deckHash !== deck.deckHash ||
    input.ownDeckSnapshot.deckSnapshotId !== deck.deckSnapshotId
  )
    throw Error("maestro:input_binding");
  const positions = new WeakMap<CorpTurnStep, GameState>();
  const forecast = createCorpTurnForecast(
    state,
    includeIncome,
    positions,
    includeIncome && input.profileId === "corp-maestro-v0.1-hard"
      ? (discard) => {
          const current = buildAiDecisionInput(discard, "corp", {
            profileId: input.profileId,
            difficulty: input.difficulty,
            ownDeckSnapshot: deck,
            decisionId: input.decisionId + ":discard:" + discard.stateVersion,
            actionNumber:
              input.actionNumber + discard.stateVersion - state.stateVersion,
          });
          const decision = chooseAiAction(current, {
            persistTacticalPlanMemory: false,
          });
          const selection = decision.selectedChoices;
          if (
            !decision.actionId ||
            typeof selection?.choiceId !== "string" ||
            !Array.isArray(selection.selectedOptionIds) ||
            !selection.selectedOptionIds.every(
              (id): id is string => typeof id === "string",
            )
          )
            throw Error("maestro:discard_selection");
          return {
            actionId: decision.actionId,
            selectedChoices: {
              choiceId: selection.choiceId,
              selectedOptionIds: selection.selectedOptionIds,
            },
          };
        }
      : undefined,
  );
  const options: { option: CorpTurnOption; head: string; path: number[] }[] =
    [];
  // A handle identifies one edge, including its entire native parent path.
  // Never reuse by action type, nominal cost, site or equal-looking view.
  const starts = new Map<string, Reply>();
  const next = new Map<number, Reply>();
  const prefixes = new Map<
    string,
    { after: GameState; risk?: ReturnType<typeof buildCorpReview>["risk"] }
  >();
  function resolve(handle: number) {
    const row = options[handle];
    if (!Number.isSafeInteger(handle) || !row)
      throw Error("maestro:unknown_option");
    return row;
  }
  function publish(step: CorpTurnStep, head: string, path: number[]): Reply {
    if (!step.known) return { kind: "step", value: step };
    const after = positions.get(step);
    if (after) prefixes.set(reviewPrefix(input, head, path), { after });
    const continuations = step.continuations.map((option) => {
      const handle = options.push({ option, head, path }) - 1;
      const { matches, project, ...facts } = option;
      return { ...facts, handle };
    });
    return { kind: "step", value: { ...step, continuations } };
  }
  return (request) => {
    if (forecast.version !== state.stateVersion) throw Error("maestro:stale");
    switch (request.kind) {
      case "wait":
        return { kind: "wait", value: forecast.wait() };
      case "start": {
        const { head } = request;
        if (!input.legalActions.some((a) => a.actionId === head))
          throw Error("maestro:unknown_head");
        const hit = starts.get(head);
        if (hit) return hit;
        const result = publish(forecast.start(head), head, []);
        starts.set(head, result);
        return result;
      }
      case "next": {
        const { option, head, path } = resolve(request.handle);
        const hit = next.get(request.handle);
        if (hit) return hit;
        const result = publish(option.project(), head, [
          ...path,
          request.handle,
        ]);
        next.set(request.handle, result);
        return result;
      }
      case "matches":
        return {
          kind: "matches",
          value: resolve(request.handle).option.matches(request.action),
        };
      case "risk": {
        const read = prefixes.get(request.prefix)?.risk;
        if (!read) throw Error("maestro:uncertified_risk");
        return {
          kind: "risk",
          prefix: request.prefix,
          value: read(request.actionId, request.version),
        };
      }
      case "position": {
        const prefix = reviewPrefix(input, request.head, request.path);
        const certified = prefixes.get(prefix);
        if (!certified) throw Error("maestro:uncertified_prefix");
        const { after } = certified;
        const review = buildCorpReview(after, {
          actionNumber: input.actionNumber + request.path.length + 1,
          decisionId: input.decisionId + ":projected:" + after.stateVersion,
          profileId: input.profileId,
          difficulty: input.difficulty,
          ownDeckSnapshot: deck,
        });
        if (review.pending.length) certified.risk = review.risk;
        // A certified prefix owns a fresh state. Do not copy the initial
        // bid, head, prevention budget or permission into this position.
        const position =
          review.input.playerView.own.clicks > 0 &&
          hasPunishSource(review.input.playerView)
            ? withDecisionLocalCorpPunishRouteQuotes(review.input, (request) =>
                quoteCorpPunishRoute(after, request),
              )
            : review.input;
        return {
          kind: "position",
          prefix,
          pending: review.pending,
          // Keep this controller's scheduling capability on its own prefix.
          value: {
            ...review.input,
            playerView: position.playerView,
            ...(input.corpLateCampaignWindowAvailable === true
              ? { corpLateCampaignWindowAvailable: true }
              : {}),
          },
        };
      }
    }
  };
}
