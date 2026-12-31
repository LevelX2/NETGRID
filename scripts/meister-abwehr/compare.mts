import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { RezScenario } from "../../packages/ai/src/corp/defense/agenda-run-economy";
import type { Observation } from "./capture.mts";

type Recorded = Observation["frames"][number];
type Frame = Pick<
  Recorded,
  | "turn"
  | "corp"
  | "runner"
  | "source"
  | "access"
  | "ended"
  | "board"
  | "rejected"
  | "evidence"
  | "bypass"
  | "rig"
  | "points"
  | "legal"
> &
  Partial<
    Pick<Recorded, "run" | "server" | "approach" | "active" | "payment">
  > & {
    cmd: Pick<Recorded["cmd"], "index" | "action" | "side" | "type">;
  };
type Decision = Pick<
  Observation["decisions"][number],
  "index" | "turn" | "type" | "bound" | "stop" | "cash" | "scenarios"
> & { steps: readonly { type: string }[] | undefined };
type Comparison = {
  start: Pick<Observation["start"], "id" | "corp">;
  termination: Observation["termination"];
  frames: Frame[];
  decisions: Decision[];
};

// Trials with different preparation times are mutually exclusive. Count
// only the same ICE at the same price across all modeled approaches.
// Keep every other case, including a zero-cost rez, as evidence.
export function expectations(scenarios: readonly RezScenario[]) {
  return [...new Set(scenarios.map((s) => s.server))].flatMap((server) => {
    const variants = scenarios.filter((s) => s.server === server);
    const ids = new Set(
      variants.flatMap((s) => s.selected.map((i) => i.source)),
    );
    return [...ids].map((source) => {
      const prices = variants.map((s) => {
        const entries = s.selected.filter((i) => i.source === source);
        assert(entries.length <= 1, "meister:duplicate_rez_item");
        return entries[0]?.credits ?? null;
      });
      const credits = prices.every((p) => p === prices[0]) ? prices[0]! : null;
      return {
        server,
        source,
        credits,
        prices,
        stops: variants.every((s) => s.stops),
      };
    });
  });
}

function reaction(
  window: Frame[],
  end: Frame,
  {
    server,
    source,
    credits,
  }: { server: string; source: string; credits: number },
) {
  const relevant = window.filter(
    (f) => f.server === server && f.approach === source,
  );
  const first = relevant[0];
  if (!first) return { status: "unreached" as const, offered: false };
  assert(first.run !== undefined);
  const run = window.filter((f) => f.run === first.run);
  const answer = relevant.find(
    (f) =>
      f.run === first.run &&
      f.cmd.side === "corp" &&
      ((f.cmd.type === "rez_ice" && f.source === source) ||
        f.cmd.type === "decline_rez"),
  );
  const at = answer ?? first;
  const offered = !!answer?.legal?.some(
    (a) => a.type === "rez_ice" && a.source === source,
  );
  const payment =
    answer?.cmd.type === "rez_ice"
      ? run.find(
          (f) =>
            f.cmd.index >= answer.cmd.index &&
            f.payment?.origin === answer.cmd.action,
        )
      : undefined;
  const changed =
    at.bypass ||
    !isDeepStrictEqual(end.rig, at.rig) ||
    !isDeepStrictEqual(end.points, at.points);
  const priorities = [...(at.rejected ?? []), ...(at.evidence ?? [])].filter(
    (x) =>
      x.includes("preserves_score_reserve_required:") ||
      x.includes("cheaper_inner_stop:") ||
      x.includes("corp_preserve_conditional_access:"),
  );
  // Report the justification separately from the result. A later theft
  // or a second attack may never explain a previous choice.
  const reason = () => {
    if (first.active) return "already_active";
    if (!answer) return "no_response";
    if (!offered)
      return at.corp < credits ? "cash_below_quote" : "no_longer_legal";
    if (answer.cmd.type === "rez_ice")
      return payment ? "activated" : "payment_open";
    if (changed) return "changed_view";
    if (priorities.length) return "other_priority";
    return "unexplained";
  };
  return {
    status: reason(),
    offered,
    run: first.run,
    index: at.cmd.index,
    available: at.corp,
    runnerCredits: at.runner,
    priorities,
    bypass: at.bypass,
    rejected: at.rejected,
    paid: payment?.payment?.credits,
    paymentIndex: payment?.cmd.index,
    access: run.some((f) => f.access || f.cmd.type === "access_card")
      ? true
      : run.some((f) => f.ended)
        ? false
        : null,
    laterRez: relevant.find(
      (f) =>
        f.run !== first.run &&
        f.cmd.type === "rez_ice" &&
        f.source === source &&
        f.payment,
    )?.cmd.index,
  } as const;
}

export function compareDefense(game: Comparison) {
  const { frames, decisions } = game;
  const last = new Map(
    decisions.filter((d) => d.type !== "end_turn").map((d) => [d.turn, d]),
  );
  const windows = [...last.values()].flatMap((d) => {
    // Bind only the last planned head actually executed before handover.
    // An earlier forecast may have priced a continuation never played.
    const end = frames[d.index + 1];
    if (
      !d.bound ||
      d.stop !== "turn_complete" ||
      d.steps?.length !== 1 ||
      d.steps[0]!.type !== d.type ||
      !d.scenarios ||
      end?.cmd.type !== "end_turn" ||
      end.turn !== d.turn ||
      end.corp !== d.cash
    )
      return [];
    const deadline = d.turn + 1;
    const window = frames.filter((f) => f.turn === deadline);
    if (
      !window.length ||
      (game.termination === "action_limit" && window.at(-1) === frames.at(-1))
    )
      return [];
    const quotes = expectations(d.scenarios)
      .map((q) => {
        const ice = end.board
          ?.find((s) => s.id === q.server)
          ?.ice.find((i) => i.id === q.source);
        assert(ice && !ice.active, "meister:unbound_rez_source");
        const forecasts = decisions
          .filter(
            (x) =>
              x.turn === d.turn &&
              x.bound &&
              x.scenarios?.some(
                (s) =>
                  s.server === q.server &&
                  s.selected.some((c) => c.source === q.source),
              ),
          )
          .map((x) => x.index);
        return {
          ...q,
          index: d.index,
          deadline,
          forecasts,
          card: ice.card,
          response:
            q.credits === null
              ? null
              : reaction(window, end, { ...q, credits: q.credits }),
        };
      })
      .sort(
        (a, b) =>
          (a.response?.index ?? frames.length) -
          (b.response?.index ?? frames.length),
      );
    return [{ index: d.index, deadline, quotes }];
  });
  const quotes = windows.flatMap((w) => w.quotes);
  const fixed = quotes.filter((q) => q.response !== null);
  const reached = fixed.filter((q) => q.response!.status !== "unreached");
  const offered = reached.filter((q) => q.response!.offered);
  const paid = offered.filter((q) => q.response!.status === "activated");
  const attacks = new Map(
    reached.map((q) => [
      q.deadline + "/" + q.response!.run,
      q.response!.access,
    ]),
  );
  return {
    id: game.start.id,
    corp: game.start.corp,
    quotes,
    counts: {
      turns: last.size,
      bound: windows.length,
      distinct: quotes.length,
      conditional: quotes.length - fixed.length,
      expected: fixed.length,
      reached: reached.length,
      offered: offered.length,
      activated: paid.length,
      credits: paid.reduce((n, q) => n + q.response!.paid!, 0),
      differentPrice: paid.filter((q) => q.response!.paid !== q.credits).length,
      runs: attacks.size,
      access: [...attacks.values()].filter(Boolean).length,
      open: [...attacks.values()].filter((x) => x === null).length,
    },
  };
}
