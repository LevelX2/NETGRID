/** Read-only, offline, after-the-fact report; never modifies G2 selection or winner labels. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  applyAction,
  applyRandomizedIceInstallSelection,
  applyRandomizedTurnPlanSelection,
  applyRandomizedTraceBidSelection,
  getLegalActions,
  hashState,
  CARD_DEFINITIONS_BY_ID,
} from "../packages/engine/src/index";
import { replayActionFromPayload } from "../packages/engine/src/game/events/replay-action-payload";
import type { GameState } from "../packages/shared/src/index";
import type { G2Game } from "./corp-g2-native.mts";
import type { Origin } from "./corp-g2-design.mts";
const { pilot } = JSON.parse(
  readFileSync(
    new URL("../.dot/001/01-Pilotplan.json", import.meta.url),
    "utf8",
  ),
) as { pilot: Origin[] };
const approved = new Map(pilot.map((o) => [o.id, o]));

export function diagnoseReplay(g: G2Game) {
  assert.deepEqual(g.start, approved.get(g.start.id), "analysis:pilot_scope");
  assert(g.lane === "B" || g.lane === "T", "analysis:lane");
  assert(g.replay.initial, "analysis:missing_initial");
  let s = structuredClone({
    ...g.replay.initial,
    eventLog: g.replay.initial.eventLog.slice(0, 1),
  });
  const typ = (state: GameState, id: string) =>
    CARD_DEFINITIONS_BY_ID[state.cardInstances[id]?.definitionId ?? 0]?.type;
  const agenda = (state: GameState, id: string) => typ(state, id) === "agenda";
  const d = {
    firstLegalAgenda: null as number | null,
    firstActualAgenda: null as number | null,
    firstScore: null as number | null,
    agendaScored: 0,
    hqAgendaRiskTurns: 0,
    agendaDiscardedFromHQ: 0,
    agendaLostFromArchives: 0,
    agendaLostFromArchivesDirectlyAfterHqDiscard: 0,
    rdCardCountAtEnd: 0,
    legalAgendaRichCredit: 0,
    richCreditWithMatchingIceLegal: 0,
    threeCreditRichLegalAgenda: 0,
    richCreditRejectedSameFortWithProtection: null as number | null,
  };
  let richStreak = 0,
    index = 0,
    streakTurn: number | undefined;
  const hqRiskTurns = new Set<number>();
  const hqDiscardsStillInArchives = new Set<string>();
  const opts = { publicEventsMode: "latest" } as const;
  for (const e of g.replay.events) {
    if (e.type === "game_created") {
      assert.equal(hashState(s), e.stateHashAfter);
      continue;
    }
    const actor = e.publicPayload.actor;
    assert(actor === "corp" || actor === "runner", "analysis:actor");
    assert.equal(
      e.stateVersionBefore,
      s.stateVersion,
      "analysis:state_version",
    );
    const cmd = replayActionFromPayload(e.privatePayload?.[actor]?.action);
    assert(cmd, "analysis:command");
    if (actor === "corp" && s.timingPoint === "corp_action.main") {
      const legal = getLegalActions(s, "corp");
      const source = (a: (typeof legal)[number]) =>
        s.cardInstances[a.source] ? a.source : String(a.payload?.cardId ?? "");
      const installs = legal.filter((a) => a.type === "install_card");
      const agendas = installs.filter((a) => agenda(s, source(a)));
      const fort = (a: (typeof legal)[number]) =>
        a.payload?.serverId ?? a.payload?.targetServerId;
      const anyMatching = installs.some(
        (a) =>
          typ(s, source(a)) === "ice" &&
          fort(a) !== undefined &&
          agendas.some((q) => fort(q) === fort(a)),
      );
      if (agendas.length) d.firstLegalAgenda ??= index;
      if (
        s.turnSerial !== undefined &&
        s.corp.hq.length > s.corp.maxHandSize &&
        s.corp.hq.some((id) => agenda(s, id))
      )
        hqRiskTurns.add(s.turnSerial);
      const actionId = "kind" in cmd ? undefined : cmd.actionId;
      const gain = legal.some(
        (a) =>
          a.actionId === actionId &&
          a.type === "gain_credit" &&
          a.source === "basic_action",
      );
      if (gain && s.corp.credits >= 10 && agendas.length) {
        d.legalAgendaRichCredit++;
        if (anyMatching) d.richCreditWithMatchingIceLegal++;
      }
      if (
        gain &&
        s.corp.clicks === 3 &&
        s.corp.credits >= 10 &&
        agendas.length
      ) {
        richStreak = 1;
        streakTurn = s.turnSerial;
      } else if (gain && richStreak && streakTurn === s.turnSerial) {
        richStreak++;
        if (richStreak === 3) {
          d.threeCreditRichLegalAgenda++;
          richStreak = 0;
        }
      } else richStreak = 0;
    }
    const result = !("kind" in cmd)
      ? applyAction(s, cmd, opts)
      : cmd.kind === "engine_randomized_ice_install_selection"
        ? applyRandomizedIceInstallSelection(s, cmd, opts)
        : cmd.kind === "engine_randomized_turn_plan_selection"
          ? applyRandomizedTurnPlanSelection(s, cmd, opts)
          : applyRandomizedTraceBidSelection(s, cmd, opts);
    assert(result.ok, "analysis:apply");
    assert.equal(result.stateHash, e.stateHashAfter, "analysis:state_hash");
    const next = result.state;
    if (
      actor === "corp" &&
      Object.entries(next.cardInstances).some(
        ([id, a]) =>
          a.zone.zone === "serverRoot" &&
          agenda(next, id) &&
          s.cardInstances[id]?.zone.zone !== "serverRoot",
      )
    )
      d.firstActualAgenda ??= index;
    const scored = next.corp.scoreArea.filter(
      (id) => !s.corp.scoreArea.includes(id) && agenda(next, id),
    ).length;
    if (scored) {
      d.firstScore ??= index;
      d.agendaScored += scored;
    }
    if (
      actor === "corp" &&
      (e.publicPayload.discardResolved === true || e.type.includes("discard"))
    ) {
      const discarded = s.corp.hq.filter(
        (id) => agenda(s, id) && next.corp.archives.includes(id),
      );
      d.agendaDiscardedFromHQ += discarded.length;
      for (const id of discarded) hqDiscardsStillInArchives.add(id);
    }
    const stolenFromArchives = s.corp.archives.filter(
      (id) =>
        agenda(s, id) &&
        next.runner.scoreArea.includes(id) &&
        !s.runner.scoreArea.includes(id),
    );
    d.agendaLostFromArchives += stolenFromArchives.length;
    d.agendaLostFromArchivesDirectlyAfterHqDiscard += stolenFromArchives.filter(
      (id) => hqDiscardsStillInArchives.has(id),
    ).length;
    for (const id of hqDiscardsStillInArchives)
      if (!next.corp.archives.includes(id))
        hqDiscardsStillInArchives.delete(id);
    s = next;
    index++;
  }
  assert.equal(hashState(s), g.result.finalStateHash, "analysis:end_hash");
  d.hqAgendaRiskTurns = hqRiskTurns.size;
  d.rdCardCountAtEnd = s.corp.rd.length;
  return d;
}

for (const p of process.argv.slice(2)) {
  const g = JSON.parse(gunzipSync(readFileSync(p)).toString()) as G2Game;
  console.log(
    JSON.stringify({
      origin: g.start.id,
      lane: g.lane,
      variant:
        /-(b|t1|t2)-[1-9][0-9]*\.json\.gz$/.exec(p)?.[1]?.toUpperCase() ?? null,
      end: g.result.reason,
      seed: g.start.seed,
      diagnosis: diagnoseReplay(g),
    }),
  );
}
