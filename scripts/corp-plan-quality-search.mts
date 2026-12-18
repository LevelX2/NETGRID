import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../packages/engine/src/index";
import type { GameState } from "../packages/shared/src/index";
import { hash } from "./corp-paired-decks.mts";

const kinds = [
  "score_agenda",
  "install_card",
  "advance_card",
  "gain_credit",
] as const;
// Intentionally conservative first probe. Unknown choices, cards drawn, random
// outcomes, changed priority, and other action families cannot be searched here.
export function boundedNativeProbe(start: GameState) {
  const effects: {
    first: string;
    kinds: string[];
    credits: number;
    points: number;
    end: "same_window" | "game_over";
    iceFirst: boolean;
  }[] = [];
  const limits: Record<string, number> = {};
  const bump = (s: string) => {
    limits[s] = (limits[s] ?? 0) + 1;
  };
  const v0 = getPlayerView(start, "corp");
  let attempted = 0;
  const visit = (
    s: GameState,
    line: string[],
    first: string | null,
    iceFirst = false,
  ) => {
    if (line.length >= 3) {
      bump("depth");
      return;
    }
    const legal = getLegalActions(s, "corp"),
      old = getPlayerView(s, "corp");
    const ice = new Set(
      old.own.gripOrHq
        .filter((c) => c.known && c.type === "ice")
        .map((c) => c.instanceId),
    );
    const offers = kinds.flatMap((k) =>
      legal
        .filter(
          (x) =>
            x.type === k &&
            (k !== "install_card" || ice.has(String(x.payload?.cardId))),
        )
        .sort((a, b) => a.actionId.localeCompare(b.actionId)),
    );
    if (legal.length > offers.length) bump("unsupported_action_family");
    for (const a of offers) {
      if (attempted >= 24) {
        bump("node_budget");
        return;
      }
      if (a.choiceRequirements?.length) {
        bump("unknown_choice");
        continue;
      }
      attempted++;
      const r = applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        actionId: a.actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: "study-" + hash([line, a.actionId]),
      });
      if (!r.ok) {
        bump("native_rejected");
        continue;
      }
      const next = r.state,
        v = getPlayerView(next, "corp");
      const expectedHand =
        a.type === "install_card"
          ? old.own.gripOrHq.filter((c) => c.instanceId !== a.payload?.cardId)
          : old.own.gripOrHq;
      if (
        next.randomCounter !== s.randomCounter ||
        hash(v.own.gripOrHq) !== hash(expectedHand) ||
        v.own.stackOrRdCount !== old.own.stackOrRdCount ||
        v.opponent.handCount !== old.opponent.handCount
      ) {
        bump("unknown_information");
        continue;
      }
      // Even legal run/trigger/paid windows are not resolved speculatively.
      if (next.timingPoint !== "corp_action.main") {
        bump("different_timing_or_end");
        continue;
      }
      const t = [...line, a.type],
        f = first ?? hash(a.actionId);
      const iceBranch = first === null ? a.type === "install_card" : iceFirst;
      effects.push({
        iceFirst: iceBranch,
        first: f,
        kinds: t,
        credits: v.own.credits - v0.own.credits,
        points: v.own.agendaPoints - v0.own.agendaPoints,
        end: "same_window",
      });
      visit(next, t, f, iceBranch);
    }
  };
  const before = hashState(start);
  if (start.timingPoint === "corp_action.main") visit(start, [], null);
  if (hashState(start) !== before)
    throw Error("diagnostic mutated original state");
  return { attempted, effects, limits };
}
