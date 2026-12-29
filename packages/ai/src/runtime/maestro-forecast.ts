import {
  applyAction,
  getLegalActions,
  createCorpTurnForecast,
  type CorpTurnForecast,
  type CorpTurnOption,
  type CorpTurnStep,
} from "@netgrid/engine";
import type { DeckSnapshot } from "@netgrid/decks";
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
  | { kind: "context"; value: ReturnType<typeof corpStrategyContext> }
  | { kind: "wait"; value: ReturnType<CorpTurnForecast["wait"]> }
  | { kind: "step"; value: Step }
  | { kind: "matches"; value: boolean }
  | { kind: "position"; value: ReturnType<typeof projectedCorpInput> };

export type MaestroQuote = (request: Request) => Reply;
export type ForecastQuote = (request: Exclude<Request, { kind: "context" }>) => Reply;

// Server side of a single decision. Keep native projections, match functions
// and authoritative state here. Only known steps can unlock a plan review.
export function createMaestroQuote(
  state: GameState,
  input: Input,
  deck: DeckSnapshot,
): MaestroQuote {
  const forecast = createForecastQuote(state, input, deck, true);
  return (request) => {
    if (request.kind !== "context") return forecast(request);
    if (state.stateVersion !== input.playerView.stateVersion) throw Error("maestro:stale");
    const preparation = prepareBoundCorpDeck(deck);
    return {
      kind: "context",
      value: corpStrategyContext(
        input, preparation, corpOfferDeck(preparation), projectCorpPosition(input),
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
  const forecast = createCorpTurnForecast(state, includeIncome);
  const options: { option: CorpTurnOption; head: string; path: number[] }[] =
    [];
  const prefixes = new Set<string>();
  function resolve(handle: number) {
    const row = options[handle];
    if (!Number.isSafeInteger(handle) || !row)
      throw Error("maestro:unknown_option");
    return row;
  }
  function publish(step: CorpTurnStep, head: string, path: number[]): Reply {
    if (!step.known) return { kind: "step", value: step };
    if (!step.terminal) prefixes.add(JSON.stringify([head, ...path]));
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
      case "start":
        if (!input.legalActions.some((a) => a.actionId === request.head))
          throw Error("maestro:unknown_head");
        return publish(forecast.start(request.head), request.head, []);
      case "next": {
        const { option, head, path } = resolve(request.handle);
        return publish(option.project(), head, [...path, request.handle]);
      }
      case "matches":
        return {
          kind: "matches",
          value: resolve(request.handle).option.matches(request.action),
        };
      case "position":
        if (!prefixes.has(JSON.stringify([request.head, ...request.path])))
          throw Error("maestro:uncertified_prefix");
        return {
          kind: "position",
          value: projectedCorpInput(
            state,
            input,
            deck,
            request.head,
            request.path.map((id) => resolve(id).option),
          ),
        };
    }
  };
}

function continuationAction(state: GameState, step: CorpTurnOption) {
  const hits = getLegalActions(state, "corp").filter(step.matches);
  if (hits.length !== 1) throw Error("corp_projection:action_binding");
  return hits[0]!.actionId;
}

function project(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    clientKnownStateVersion: state.stateVersion,
    actionId,
  }, { publicEventsMode: "latest" });
  if (
    !result.ok ||
    result.state.timingPoint !== "corp_action.main" ||
    result.state.winner !== null ||
    result.state.randomCounter !== state.randomCounter
  )
    throw Error("corp_projection:invalid_prefix");
  return result.state;
}

// Only a known prefix certified by the native forecast may be projected.
// The authoritative state stays with the simulator or the server.
function projectedCorpInput(
  state: GameState,
  current: Input,
  deck: AiDeckStrategyDeckSnapshot,
  head: string,
  path: readonly CorpTurnOption[],
) {
  let after = project(state, head);
  for (const step of path)
    after = project(
      after,
      continuationAction(after, step),
    );
  const input = buildAiDecisionInput(after, "corp", {
    actionNumber: current.actionNumber + path.length + 1,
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
