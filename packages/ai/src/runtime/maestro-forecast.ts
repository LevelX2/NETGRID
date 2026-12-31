import {
  createCorpTurnForecast,
  type CorpTurnForecast,
  type CorpTurnOption,
  type CorpTurnStep,
} from "@netgrid/engine";
import type { DeckSnapshot } from "@netgrid/decks";
import type { CorpSearchMethod } from "../plans/corp-strategy-choice";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { buildAiDecisionInput } from "./ai-decision-input";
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
  | { kind: "position"; value: ReturnType<typeof projectedCorpInput> };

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
  const forecast = createCorpTurnForecast(state, includeIncome, positions);
  const options: { option: CorpTurnOption; head: string; path: number[] }[] =
    [];
  // A handle identifies one edge, including its entire native parent path.
  // Never reuse by action type, nominal cost, site or equal-looking view.
  const starts = new Map<string, Reply>();
  const next = new Map<number, Reply>();
  const prefixes = new Map<string, GameState>();
  function resolve(handle: number) {
    const row = options[handle];
    if (!Number.isSafeInteger(handle) || !row)
      throw Error("maestro:unknown_option");
    return row;
  }
  function publish(step: CorpTurnStep, head: string, path: number[]): Reply {
    if (!step.known) return { kind: "step", value: step };
    const after = positions.get(step);
    if (after) prefixes.set(JSON.stringify([head, ...path]), after);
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
      case "position": {
        const after = prefixes.get(
          JSON.stringify([request.head, ...request.path]),
        );
        if (!after) throw Error("maestro:uncertified_prefix");
        return {
          kind: "position",
          value: projectedCorpInput(
            after,
            input,
            deck,
            request.path.length + 1,
          ),
        };
      }
    }
  };
}

// Rebuild the side-filtered input on the exact native state certified by
// this forecast. No replay of earlier clicks or reuse of old legal actions.
function projectedCorpInput(
  after: GameState,
  current: Input,
  deck: AiDeckStrategyDeckSnapshot,
  depth: number,
) {
  const input = buildAiDecisionInput(after, "corp", {
    actionNumber: current.actionNumber + depth,
    decisionId: current.decisionId + ":projected:" + after.stateVersion,
    profileId: current.profileId,
    difficulty: current.difficulty,
    ownDeckSnapshot: deck,
  });
  // This is the same controller inside its current, certified turn prefix.
  // Retain its scheduling capability, never a future action/quote.
  return current.corpLateCampaignWindowAvailable === true
    ? { ...input, corpLateCampaignWindowAvailable: true as const }
    : input;
}
