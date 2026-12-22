import assert from "node:assert/strict";
import {
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index";
import { agendaPointsForScoredCard } from "../../packages/engine/src/game/win-conditions";
import { assertAiInputIsSideSafe } from "../../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { compactAppliedEvidence } from "../corp-g2-observation.mts";
import { hash } from "../corp-paired-decks.mts";

type State = Capture["stateBefore"];

function definition(s: State, id: string) {
  const card = CARD_DEFINITIONS_BY_ID[s.cardInstances[id]!.definitionId];
  assert(card, "fort:missing_card");
  return card;
}

function hq(s: State) {
  return s.corp.hq.filter((id) => definition(s, id).type === "agenda").length;
}

function siteOf(s: State, id: string) {
  if (s.corp.hq.includes(id)) return "hq";
  if (s.corp.rd.includes(id)) return "rd";
  const site = s.corp.servers.find((x) => x.root.includes(id));
  if (site) return site.id;
  const zone = s.cardInstances[id]!.zone.zone;
  if (zone === "archives") return "archives";
  throw Error("fort:untracked_agenda_source:" + zone);
}

function proof(d: Capture) {
  assert(assertAiInputIsSideSafe(d.input), "fort:unsafe_input");
  assert(
    !d.decision.fallbackUsed && !d.decision.timeoutUsed,
    "fort:unconfirmed_decision",
  );
  const { stateBefore: s, stateAfter: t, legalAction: a } = d;
  assert.equal(d.input.actionNumber, d.actionIndex);
  assert.equal(a.expiresAtStateVersion, s.stateVersion);
  assert(
    d.input.legalActions.some((x) => x.actionId === a.actionId),
    "fort:unbound",
  );
  return {
    index: d.actionIndex,
    side: d.side,
    type: a.type,
    command: hash([d.application.kind, d.application.command]),
    input: hash(d.input),
    legal: hash(d.input.legalActions),
    randomness: hash([
      s.randomCounter,
      s.randomDrawRecords,
      t.randomCounter,
      t.randomDrawRecords,
      d.application.kind === "direct" ? null : d.application.receipt,
    ]),
    history: hash([s.eventLog.length, t.eventLog.slice(s.eventLog.length)]),
    stateBefore: hashState(s),
    stateAfter: hashState(t),
  };
}

export type FortRun = {
  id: NonNullable<State["run"]>["runId"];
  start: number;
  target: string;
  success: boolean;
  ended: boolean;
  clicks: number;
  accesses: number;
  points: number;
  startType: string;
  quote: number;
  paidAt?: number;
  rez: number;
};
// Ending a turn can discard unused clicks. A payment must also have
// consumed Runner capacity in the Engine.
function runnerClicks(s: State, t: State, side: Capture["side"]) {
  if (side !== "runner" || s.runner.clicks <= t.runner.clicks) return 0;
  const before = s.runnerTurnFlags?.runnerActionOrdinal;
  const after = t.runnerTurnFlags?.runnerActionOrdinal;
  assert(
    typeof before === "number" && typeof after === "number" && after >= before,
    "fort:runner_ordinal",
  );
  return Math.min(s.runner.clicks - t.runner.clicks, after - before);
}

export function observeFort(seed: string, matchId: string, traceAgendas = false) {
  // Join an installation to its own later score or loss, even when the
  // next copy has the same definition and the server name is recycled.
  const agendaHistory: {
    install: number;
    index: number;
    turn: number;
    site: string;
    action: string;
    side: string;
    credits: number;
    delta: number;
    counters: number;
    remaining: number;
    phase: string;
  }[] = [];
  const tracked = new Map<string, { install: number; site: string }>();
  const proofs: ReturnType<typeof proof>[] = [];
  const turns: {
    turn: number;
    first: number;
    hand: number;
    end: number | null;
  }[] = [];
  const scores: {
    index: number;
    turn: number;
    site: string;
    card: number;
    reused: boolean;
    installedTurn: number;
  }[] = [];
  const thefts: {
    index: number;
    turn: number;
    site: string;
    card: number;
    points: number;
    accessIndex?: number;
  }[] = [];
  const programs = new Map<string, { site: string; index: number }>();
  const runs: FortRun[] = [];
  const installs: {
    index: number;
    turn: number;
    site: string;
    card: number;
    layers: number;
    reuse: boolean;
  }[] = [];
  const recent = new Map<string, string[]>();
  const installed = new Map<string, { turn: number; reuse: boolean }>();
  const main: {
    index: number;
    turn: number;
    action: string;
    site: string | null;
    card: number | null;
    credits: number;
    hq: number;
  }[] = [];
  let serial: number | undefined;
  let pending:
    | { index: number; clicks: number; ordinal: number | undefined }
    | undefined;
  function capture(d: Capture) {
    const {
      stateBefore: s,
      stateAfter: t,
      legalAction: a,
      actionIndex: index,
    } = d;
    assert.equal(d.seed, seed);
    assert.equal(s.matchId, matchId);
    assert.equal(t.matchId, matchId);
    assert.equal(index, proofs.length);
    const p = proof(d);
    if (index)
      assert.equal(p.stateBefore, proofs[index - 1]!.stateAfter, "fort:chain");
    proofs.push(p);
    const event = compactAppliedEvidence(d);
    if (
      s.activeSide === "corp" &&
      s.timingPoint === "corp_action.main" &&
      !s.pendingChoice
    ) {
      assert(typeof s.turnSerial === "number", "fort:no_turn");
      if (serial !== s.turnSerial) {
        serial = s.turnSerial;
        turns.push({
          turn: turns.length + 1,
          first: index,
          hand: hq(s),
          end: null,
        });
      }
      main.push({
        index,
        turn: turns.length,
        action: a.type,
        site:
          typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
        card: s.cardInstances[a.source]?.definitionId ?? null,
        credits: s.corp.credits,
        hq: hq(s),
      });
    }
    const turn = turns.length;
    // Passing priority during a run is not a new Runner turn.
    if (
      turn &&
      s.turnSerial === serial &&
      t.turnSerial !== serial &&
      !t.winner
    ) {
      assert.equal(t.activeSide, "runner", "fort:unexpected_turn");
      const current = turns.at(-1)!;
      assert.equal(current.end, null, "fort:duplicate_handover");
      current.end = hq(t);
    }
    const added = t.corp.scoreArea.filter(
      (x) =>
        !s.corp.scoreArea.includes(x) && definition(t, x).type === "agenda",
    );
    for (const card of added) {
      const site = siteOf(s, card);
      const source = installed.get(card);
      assert(source, "fort:missing_installation");
      scores.push({
        turn,
        index,
        site,
        card: t.cardInstances[card]!.definitionId,
        reused: source.reuse,
        installedTurn: source.turn,
      });
      const fort = t.corp.servers.find((x) => x.id === site);
      if (fort?.ice.length) recent.set(site, [...fort.ice]);
    }
    if (event.scoreEvents) assert(added.length, "fort:score_not_bound");
    // A name can be recycled. Only a layer that survived from the score counts.
    for (const [key, ice] of recent) {
      const site = t.corp.servers.find((x) => x.id === key);
      if (!site || !ice.some((x) => site.ice.includes(x))) recent.delete(key);
    }
    for (const site of t.corp.servers)
      for (const card of site.root) {
        if (definition(t, card).type !== "agenda" || !s.corp.hq.includes(card))
          continue;
        const reuse = recent.has(site.id);
        installed.set(card, { turn, reuse });
        if (traceAgendas) tracked.set(card, { install: index, site: site.id });
        installs.push({
          index,
          turn,
          site: site.id,
          card: t.cardInstances[card]!.definitionId,
          layers: site.ice.length,
          reuse,
        });
      }
    if (traceAgendas)
      for (const [card, row] of tracked) {
        const present = t.corp.servers
          .find((site) => site.id === row.site)
          ?.root.includes(card);
        const phase = !present
          ? t.corp.scoreArea.includes(card)
            ? "score"
            : t.runner.scoreArea.includes(card)
              ? "stolen"
              : "left"
          : index === row.install
            ? "installed"
            : t.turnSerial !== s.turnSerial
              ? "turn"
              : t.run?.runId !== s.run?.runId
                ? "run"
                : "payment";
        const old = s.cardInstances[card]!,
          next = t.cardInstances[card]!;
        const delta = t.corp.credits - s.corp.credits;
        if (
          phase !== "payment" ||
          delta ||
          old.advancementCounters !== next.advancementCounters
        ) {
          const counters = (present ? next : old).advancementCounters;
          const threshold = getPlayerView(present ? t : s, "corp")
            .servers.find((x) => x.id === row.site)
            ?.root.find((x) => x.instanceId === card)?.advancementRequirement;
          assert(threshold !== undefined, "fort:agenda_requirement");
          agendaHistory.push({
            ...row,
            index,
            turn,
            side: d.side,
            action: a.type,
            credits: t.corp.credits,
            delta,
            counters,
            remaining: Math.max(0, threshold - counters),
            phase,
          });
        }
        if (!present) tracked.delete(card);
      }
    const before = s.runnerTurnFlags;
    const after = t.runnerTurnFlags;
    assert(
      before?.runAttemptsThisGame === runs.length &&
        typeof after?.runAttemptsThisGame === "number",
      "fort:run_count",
    );
    const started = after.runAttemptsThisGame === runs.length + 1;
    const paid = runnerClicks(s, t, d.side);
    if (!s.run && !s.pendingChoice) pending = undefined;
    if (!s.run && !started && paid && t.pendingChoice) {
      pending = { index, clicks: paid, ordinal: after.runnerActionOrdinal };
    }
    if (started) {
      assert(!s.run, "fort:overlapping_runs");
      const quote = a.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0);
      let target: string;
      if (t.run) {
        assert.equal(t.run.runId, t.stateVersion);
        target = t.run.attackedServerId;
      } else {
        const events = t.eventLog.slice(s.eventLog.length);
        assert.equal(events.length, 1, "fort:instant_run_event");
        const server = events[0]!.publicPayload.serverId;
        assert(
          typeof server === "string" && server !== "new_remote",
          "fort:instant_run_target",
        );
        target = server;
      }
      if (pending) {
        assert(
          s.pendingChoice &&
            pending.ordinal === after.runnerActionOrdinal &&
            !paid,
          "fort:unbound_run_payment",
        );
      }
      runs.push({
        id: t.stateVersion,
        start: index,
        target,
        success: false,
        ended: false,
        clicks: pending ? pending.clicks : 0,
        ...(pending ? { paidAt: pending.index } : {}),
        accesses: 0,
        points: 0,
        startType: a.type,
        quote,
        rez: 0,
      });
      pending = undefined;
    }
    assert.equal(runs.length, after.runAttemptsThisGame, "fort:run_gap");
    const run = started || s.run ? runs.at(-1) : undefined;
    if (run) {
      assert(!run.ended, "fort:run_already_closed");
      if (event.run) {
        assert.equal(run.id, event.run.id, "fort:run_binding");
        run.target = event.run.fort;
      }
      run.success ||= t.lastSuccessfulRunId === run.id;
      run.ended = !t.run;
      if (a.type === "access_card") run.accesses++;
      if (event.rezzed) run.rez++;
      run.clicks += paid;
    } else assert(!t.run, "fort:missing_run_start");
    // A replacement may install the accessed agenda as a program.
    // Its scoring action is later and must not credit a different run.
    for (const card of t.runner.rig.programs) {
      if (
        s.runner.rig.programs.includes(card) ||
        !t.cardInstances[card]!.installedAsRunnerProgram?.scoreAsAgendaAction
      )
        continue;
      assert.equal(definition(t, card).type, "agenda");
      programs.set(card, { site: siteOf(s, card), index });
    }
    for (const card of t.runner.scoreArea) {
      if (
        s.runner.scoreArea.includes(card) ||
        definition(t, card).type !== "agenda"
      )
        continue;
      const points = agendaPointsForScoredCard(t, card);
      const prior = programs.get(card);
      if (prior)
        assert(
          s.runner.rig.programs.includes(card) &&
            s.cardInstances[card]!.installedAsRunnerProgram
              ?.scoreAsAgendaAction,
          "fort:program_binding",
        );
      const site = prior ? prior.site : siteOf(s, card);
      thefts.push({
        turn,
        index,
        site,
        card: t.cardInstances[card]!.definitionId,
        points,
        ...(prior ? { accessIndex: prior.index } : {}),
      });
      if (run && !prior) run.points += points;
    }
  }
  return {
    proofs,
    turns,
    scores,
    thefts,
    runs,
    installs,
    main,
    capture,
    agendaHistory,
  };
}

// Include non-scoring games in the denominator. The turn of a missing
// score stays absent, and a game ending on Corp's turn has no handover.
export function fortMetrics(
  games: readonly Pick<
    ReturnType<typeof observeFort>,
    "turns" | "runs" | "scores" | "thefts" | "installs"
  >[],
) {
  const turns = games.flatMap((g) => g.turns);
  const hands = turns.flatMap((t) => (t.end === null ? [] : [t.end]));
  const runs = games.flatMap((g) => g.runs);
  const thefts = games.flatMap((g) => g.thefts);
  const installs = games.flatMap((g) => g.installs);
  const scores = games.flatMap((g) => g.scores);
  const sites = ["hq", "rd", "archives", "remote"] as const;
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const classify = (site: string) => {
    const target = /^r[1-9]\d*$/.test(site) ? "remote" : site;
    assert(
      sites.some((s) => s === target),
      "fort:unknown_site:" + site,
    );
    return target;
  };
  const reached = (i: number) =>
    games.flatMap((g) => (g.scores[i] ? [g.scores[i]!.turn] : []));
  return {
    games: games.length,
    first: reached(0),
    second: reached(1),
    scores: scores.length,
    sameTurnScores: scores.filter((s) => s.turn === s.installedTurn).length,
    installs: installs.length,
    reused: installs.filter((i) => i.reuse).length,
    scoredAfterReuse: scores.filter((i) => i.reused).length,
    reusedAcrossTurns: scores.filter(
      (s) => s.reused && s.installedTurn < s.turn,
    ).length,
    turns: turns.length,
    startHq: sum(turns.map((t) => t.hand)),
    handovers: hands.length,
    endHq: sum(hands),
    twoOrMore: hands.filter((n) => n >= 2).length,
    threeOrMore: hands.filter((n) => n >= 3).length,
    byTarget: sites.map((site) => {
      const attacks = runs.filter((r) => classify(r.target) === site);
      const lost = thefts.filter((t) => classify(t.site) === site);
      const failed = attacks.filter((r) => r.ended && !r.success);
      return {
        site,
        points: sum(lost.map((x) => x.points)),
        later: sum(
          lost.filter((x) => x.accessIndex !== undefined).map((x) => x.points),
        ),
        runs: attacks.length,
        open: attacks.filter((r) => !r.ended).length,
        clicks: sum(attacks.map((r) => r.clicks)),
        failed: failed.length,
        failedClicks: sum(failed.map((r) => r.clicks)),
        failedWithRez: failed.filter((r) => r.rez > 0).length,
        successWithoutImmediatePoints: attacks.filter(
          (r) => r.ended && r.success && !r.points,
        ).length,
      };
    }),
  };
}

// Keep the full trajectories for inspecting the divergence. Only compare
// outcomes for complete triples and HQ pressure at shared handover times.
export function fortCohort<
  T extends {
    arms: {
      termination: string;
      turns: { end: number | null }[];
    }[];
  },
>(rows: T[]) {
  const complete = rows.filter(
    (row) =>
      row.arms.length === 3 &&
      row.arms.every((a) => a.termination === "game_result"),
  );
  const shared = complete.map((r) => {
    const hands = r.arms.map((a) =>
      a.turns.flatMap((t) => (t.end === null ? [] : [t.end])),
    );
    const count = Math.min(...hands.map((h) => h.length));
    return hands.map((h) => h.slice(0, count));
  });
  const matched = [0, 1, 2].map((i) => {
    const hands = shared.flatMap((row) => row[i]!);
    return {
      handovers: hands.length,
      endHq: hands.reduce((a, b) => a + b, 0),
      twoOrMore: hands.filter((n) => n >= 2).length,
      threeOrMore: hands.filter((n) => n >= 3).length,
    };
  });
  return { complete, matched };
}
