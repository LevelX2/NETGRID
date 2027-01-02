import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import {
  diagnose,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import {
  applyChoice,
  breakCurrentSubroutine,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { passCorpApproachRezWindowIfOpen } from "../../../engine/src/test-fixtures/index-test-helpers";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

const trq = standardSnapshot(
  "standard_corp_trq20_a2_3",
  523,
  undefined,
  "1.0.0",
);
function opening(): GameState {
  let s = createGameAfterSetup({
    matchId: "meister-trq20-draw",
    seed: "meister-trq20-draw",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(runner),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  const board = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(9)
    .withCorpCardInHq(575)
    .withCorpCardInHq(573);
  board
    .withRezzedCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("rd", 465);
  while (s.corp.rd.length > 34) {
    const id = s.corp.rd.at(-1)!;
    removeFromAllZones(s, id);
    s.corp.archives.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: false,
    });
  }
  expect(validateGameState(s)).toMatchObject({ ok: true });
  return s;
}
function sideInput(s: GameState) {
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: trq,
  });
}

it("compares the free TRQ 20 draw from two hand cards and 34 in R&D without seeing the top card", () => {
  const first = opening();
  expect(first.corp.clicks).toBe(3);
  expect(
    first.corp.hq.every(
      (id) =>
        planningCardByDefinitionId(first.cardInstances[id]!.definitionId)
          ?.cardType !== "agenda",
    ),
  ).toBe(true);
  expect(first.corp.rd).toHaveLength(34);
  const twin = structuredClone(first);
  const top = first.corp.rd[0]!;
  const alt = twin.corp.rd.find(
    (id) =>
      twin.cardInstances[id]!.definitionId !==
      first.cardInstances[top]!.definitionId,
  )!;
  twin.corp.rd = [alt, ...twin.corp.rd.filter((id) => id !== alt)];
  expect(sideInput(first).playerView).toEqual(sideInput(twin).playerView);
  expect(getLegalActions(first, "corp")).toEqual(getLegalActions(twin, "corp"));
  const a = diagnose(first, "Maestro", trq),
    b = diagnose(twin, "Maestro", trq);
  const choice = a.summary.probe.search?.strategicChoice;
  const draw = a.summary.legal.find((x) => x.type === "draw_card")!,
    money = a.summary.legal.find((x) => x.type === "gain_credit")!;
  const drawReview = choice?.actionReviews?.find((x) => x.action === draw.id),
    moneyReview = choice?.actionReviews?.find((x) => x.action === money.id);
  expect(drawReview).toMatchObject({
    reason: "conditional_value",
    boundary: "information_boundary",
  });
  expect(moneyReview).toMatchObject({ reason: "priced" });
  const drawTerms =
    choice?.options[drawReview!.slots[0]!]!.hand?.drawOpportunity;
  expect(drawTerms).toMatchObject({
    stockKnown: true,
    remaining: 34,
    remainingClicksAfter: 2,
    extraDiscards: 0,
  });
  const old = diagnose(first, "Oldboy", trq);
  expect(old.summary.legal.find((x) => x.id === old.summary.choice)?.type).toBe(
    "gain_credit",
  );
  expect(drawReview?.slots.length).toBeGreaterThan(0);
  expect(moneyReview?.slots.length).toBeGreaterThan(0);
  expect(a.summary.choice).toBe(b.summary.choice);
  verifyReplay(first, a.state);
  verifyReplay(twin, b.state);
});

function moveCopies(
  s: GameState,
  def: number,
  n: number,
  zone: "hq" | "archives" | "scoreArea" | "rig",
) {
  const cards = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === def)
    .slice(0, n);
  expect(cards).toHaveLength(n);
  for (const c of cards) {
    const id = c.instanceId;
    removeFromAllZones(s, id);
    if (zone === "rig") {
      s.runner.rig.hardware.push(id);
      Object.assign(c, {
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
      });
    } else if (zone === "scoreArea") {
      s.runner.scoreArea.push(id);
      Object.assign(c, {
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: false,
      });
    } else {
      s.corp[zone].push(id);
      Object.assign(c, {
        zone: { side: "corp", zone },
        faceup: zone === "archives",
        rezzed: false,
      });
    }
  }
  return cards.map((c) => c.instanceId);
}
it("bounds a run-ending trace with a follow-up lock without claiming an automatic stop", () => {
  let s = createGameAfterSetup({
    matchId: "meister-trace-window",
    seed: "meister-trace-window",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(runner),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(417)
    .withRezzedCorpIceOnServer("hq", 476)
    .withRunnerCredits(5);
  s = play(s, read(s, "corp", "end_turn"));
  const input = sideInput(s);
  const upper = assessCorpAgendaWindowRisk(input);
  expect(upper).toMatchObject({
    knowledge: "known",
    uncertainties: expect.arrayContaining(["trace_run_lock_access_upper_bound"]),
    servers: expect.arrayContaining([expect.objectContaining({
      serverId: "hq", accessProbability: { numerator: 1, denominator: 1 },
    })]),
  });
  const oldboy = buildAiDecisionInput(s, "corp", {
    difficulty: "hard", profileId: "corp-ai-v0.9-hard", ownDeckSnapshot: trq,
  });
  expect(assessCorpAgendaWindowRisk(oldboy)).toMatchObject({
    knowledge: "unknown", reason: "unknown_protection:hq:subset_assessment_unknown",
  });
});

function recoveryBoard() {
  let s = createGameAfterSetup({
    matchId: "meister-trq20-recovery",
    seed: "meister-trq20-recovery",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(runner),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(19)
    .withRunnerCredits(5)
    .withRezzedCorpIceOnServer("r2", 459)
    .withCorpIceOnServer("r2", 464);
  const backup = moveCopies(s, 508, 2, "hq")[0]!;
  moveCopies(s, 417, 2, "hq");
  const banpei = moveCopies(s, 435, 1, "hq")[0]!;
  const siren = moveCopies(s, 132, 1, "archives")[0]!;
  // Score two other physical main-office copies, not the held pair.
  const stolen = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === 417 && !s.corp.hq.includes(c.instanceId))
    .slice(0, 2);
  for (const c of stolen) {
    removeFromAllZones(s, c.instanceId);
    s.runner.scoreArea.push(c.instanceId);
    Object.assign(c, {
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  }
  moveCopies(s, 341, 2, "rig");
  expect(validateGameState(s)).toMatchObject({ ok: true });
  return { s, backup, banpei, siren };
}

it("measures the TRQ 20 Archives recovery and redirect installation against the legal HQ alternative", () => {
  const { s, backup, banpei, siren } = recoveryBoard();
  expect(sideInput(s).playerView.opponent.agendaPoints).toBe(6);
  expect(s.corp.hq).toHaveLength(5);
  const start = diagnose(s, "Maestro", trq);
  const recover = read(s, "corp", "play_operation", backup);
  const direct = read(s, "corp", "install_card", banpei, "hq");
  expect(
    [recover.actionId, direct.actionId].every((id) =>
      start.summary.legal.some((a) => a.id === id),
    ),
  ).toBe(true);
  let next = play(s, recover);
  const option = next.pendingChoice?.options.find((o) => o.value === siren)!;
  expect(option).toBeDefined();
  next = applyChoice(next, "corp", option.id);
  expect(next.corp.hq).toContain(siren);
  next = play(next, read(next, "corp", "install_card", siren, "r2"));
  expect(next.cardInstances[siren]!.rezzed).toBe(true);
  next = play(next, read(next, "corp", "install_card", banpei, "r2"));
  expect(next.corp.credits).toBe(14);
  expect(next.corp.clicks).toBe(0);
  expect(next.corp.servers.find((x) => x.id === "r2")?.ice).toContain(banpei);
  verifyReplay(s, next);
  const defend = play(s, direct);
  expect(defend.corp.clicks).toBe(2);
  expect(defend.corp.servers.find((x) => x.id === "hq")?.ice).toContain(banpei);
  verifyReplay(s, defend);
});

it("measures Laser Wire on two vacant forts, R&D and a new fort with one click", () => {
  let s = createGameAfterSetup({
    matchId: "meister-trq20-fort",
    seed: "meister-trq20-fort",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(runner),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(23)
    .withRunnerCredits(5)
    .withCorpIceOnServer("r2", 464)
    .withCorpIceOnServer("r3", 459)
    .withCorpIceOnServer("rd", 449)
    .withCorpCardInHq(465)
    .withRunnerProgramInstalled(226);
  s.runner.memoryUsed = 1;
  s.corp.clicks = 1;
  expect(validateGameState(s)).toMatchObject({ ok: true });
  const laser = s.corp.hq[0]!;
  const actions = ["new_remote", "r2", "r3", "rd"].map((site) =>
    read(s, "corp", "install_card", laser, site),
  );
  const results = actions.map((a) => play(s, a));
  expect(results.map((x) => x.corp.credits)).toEqual([23, 22, 22, 22]);
  for (const end of results) verifyReplay(s, end);
  const d = diagnose(s, "Maestro", trq);
  const c = d.summary.probe.search?.strategicChoice;
  expect(
    actions.every((a) =>
      c?.actionReviews?.some(
        (r) => r.action === a.actionId && r.slots.length > 0,
      ),
    ),
  ).toBe(true);
});

it.each([
  { cash: 8, acute: true },
  { cash: 9, acute: true },
  { cash: 8, acute: false },
  { cash: 9, acute: false },
])(
  "compares a TRQ 20 scoring attempt against more ICE %j",
  ({ cash, acute }) => {
    const { s, banpei } = recoveryBoard();
    s.corp.credits = cash;
    if (!acute) {
      for (const id of [...s.runner.scoreArea]) {
        removeFromAllZones(s, id);
        s.corp.rd.push(id);
        Object.assign(s.cardInstances[id]!, {
          zone: { side: "corp", zone: "rd" },
          faceup: false,
          rezzed: false,
        });
      }
      RealEngineFixtureBuilder.forState(s).withRezzedCorpIceOnServer("hq", 457);
    }
    expect(validateGameState(s)).toMatchObject({ ok: true });
    const agenda = s.corp.hq.find(
      (id) => s.cardInstances[id]!.definitionId === 417,
    )!;
    const score = read(s, "corp", "install_card", agenda, "r2");
    const layer = read(s, "corp", "install_card", banpei, "r2");
    let after = play(s, score);
    for (let i = 0; i < 2; i++)
      after = play(after, read(after, "corp", "advance_card", agenda));
    expect(after.corp.credits).toBe(cash - 2);
    expect(after.cardInstances[agenda]!.advancementCounters).toBe(2);
    expect(after.corp.clicks).toBe(0);
    verifyReplay(s, after);
    const d = diagnose(s, "Maestro", trq);
    const c = d.summary.probe.search?.strategicChoice;
    expect(d.summary.legal.some((x) => x.id === score.actionId)).toBe(true);
    expect(d.summary.legal.some((x) => x.id === layer.actionId)).toBe(true);
    if (!acute)
      expect(
        [score.actionId, layer.actionId].every((id) =>
          c?.actionReviews?.some((r) => r.action === id && r.slots.length > 0),
        ),
      ).toBe(true);
  },
);

it("measures Data Wall at the native R&D approach against known R&D Express rig", () => {
  let s = createGameAfterSetup({
    matchId: "meister-trq20-rez",
    seed: "meister-trq20-rez",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(runner),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(19)
    .withRunnerCredits(5)
    .withCorpIceOnServer("rd", 449)
    .withRunnerProgramInstalled(226)
    .withRunnerProgramInstalled(252)
    .withRunnerProgramInstalled(283);
  s.runner.memoryUsed = 3;
  moveCopies(s, 351, 2, "rig");
  expect(validateGameState(s)).toMatchObject({ ok: true });
  s = play(s, read(s, "corp", "end_turn"));
  s = play(s, read(s, "runner", "start_run", undefined, "rd"));
  const ice = s.corp.servers.find((x) => x.id === "rd")!.ice[0]!;
  const rez = read(s, "corp", "rez_ice", ice),
    decline = read(s, "corp", "decline_rez");
  const input = sideInput(s);
  const visible = input.playerView.servers.find((x) => x.id === "rd")!.ice[0]!;
  const d = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
  expect(visible.effectiveRezResourceExchangeQuote).toMatchObject({
    complete: true,
    runnerBreakUnavailable: { reason: "no_visible_eligible_breaker" },
  });
  expect(d.actionId).toBe(rez.actionId);
  const paid = play(s, rez);
  expect(paid.corp.credits).toBe(18);
  const passed = play(s, decline);
  expect(passed.corp.credits).toBe(19);
  verifyReplay(s, paid);
  verifyReplay(s, passed);
});

it.each([
  { breaker: 233, pool: 2 },
  { breaker: 233, pool: 0 },
  { breaker: 286, pool: 0 },
])(
  "measures Data Wall persistent rez with an alternate wall-breaker and pool %j",
  ({ breaker, pool }) => {
    const variant = standardSnapshot("standard_runner_rd_express", 523, {
      from: 252,
      to: breaker,
    });
    let s = createGameAfterSetup({
      matchId: `meister-trq20-rez-${breaker}-${pool}`,
      seed: "meister-trq20-rez-funded",
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(trq),
      runnerDeck: buildEngineDeck(variant),
    });
    s = play(s, read(s, "corp", "mandatory_draw"));
    RealEngineFixtureBuilder.forState(s)
      .withCorpHqSize(0)
      .withCorpCredits(19)
      .withRunnerCredits(5)
      .withCorpIceOnServer("rd", 449)
      .withRunnerProgramInstalled(breaker)
      .withRunnerProgramInstalled(283);
    s.runner.memoryUsed = 2;
    moveCopies(s, 351, 2, "rig");
    expect(validateGameState(s)).toMatchObject({ ok: true });
    s = play(s, read(s, "corp", "end_turn"));
    const poolId = s.runner.rig.programs.find(
      (id) => s.cardInstances[id]!.definitionId === 283,
    )!;
    // Controlled earlier pool consumption on the same runner turn, not a new refill.
    s.cardInstances[poolId]!.counters = { bit: pool };
    s = play(s, read(s, "runner", "start_run", undefined, "rd"));
    const ice = s.corp.servers.find((x) => x.id === "rd")!.ice[0]!;
    const rez = read(s, "corp", "rez_ice", ice),
      decline = read(s, "corp", "decline_rez");
    const input = sideInput(s);
    const visible = input.playerView.servers.find((x) => x.id === "rd")!
      .ice[0]!;
    const d = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
    const quote = visible.effectiveRezResourceExchangeQuote;
    expect(quote).toMatchObject({
      complete: true,
      runnerBreak: {
        requiredCredits: breaker === 233 ? 1 : 0,
        normalCreditsRequired: breaker === 233 && pool === 0 ? 1 : 0,
        nonNormalRunCreditsApplied: breaker === 233 && pool > 0 ? 1 : 0,
      },
    });
    expect(d.actionId).toBe(breaker === 286 ? decline.actionId : rez.actionId);
    if (breaker === 286)
      expect(d.decisionDebug?.planFirstDecision?.dispositions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            actionId: rez.actionId,
            evidenceCode: expect.stringContaining(
              "corp_ice_rez_known_paid_free_pass",
            ),
          }),
        ]),
      );
    const after = play(s, rez);
    expect(after.corp.credits).toBe(18);
    verifyReplay(s, after);
  },
);

it.each([
  { interfaces: 2, agendas: 2, stopped: false, guaranteed: true },
  { interfaces: 1, agendas: 2, stopped: false, guaranteed: false },
  { interfaces: 2, agendas: 1, stopped: false, guaranteed: false },
  { interfaces: 2, agendas: 2, stopped: true, guaranteed: false },
])(
  "binds the immediate HQ terminal packet to hand changes, access depth and a stopped run %j",
  ({ interfaces, agendas, stopped, guaranteed }) => {
    const { s } = recoveryBoard();
    // Four physical HQ cards, including the requested number of agendas.
    const move = s.corp.hq.find(
      (id) => s.cardInstances[id]!.definitionId === 435,
    )!;
    removeFromAllZones(s, move);
    s.corp.rd.push(move);
    Object.assign(s.cardInstances[move]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
    if (agendas === 1) {
      const id = s.corp.hq.find(
        (id) => s.cardInstances[id]!.definitionId === 417,
      )!;
      removeFromAllZones(s, id);
      s.corp.rd.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "corp", zone: "rd" },
        faceup: false,
        rezzed: false,
      });
      RealEngineFixtureBuilder.forState(s).withCorpCardInHq(575);
    }
    if (interfaces === 1) {
      const id = s.runner.rig.hardware.find(
        (id) => s.cardInstances[id]!.definitionId === 341,
      )!;
      removeFromAllZones(s, id);
      s.runner.stack.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "runner", zone: "stack" },
        faceup: false,
        rezzed: false,
      });
    }
    if (stopped)
      RealEngineFixtureBuilder.forState(s).withRezzedCorpIceOnServer("hq", 449);
    expect(validateGameState(s)).toMatchObject({ ok: true });
    expect(s.corp.hq).toHaveLength(4);
    const input = sideInput(s);
    expect(input.playerView.opponent.agendaPoints).toBe(6);
    const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
    expect(allocation).toMatchObject({
      status: "known",
      evidence: {
        hq: {
          accessibleCardCount: 1 + interfaces,
          guaranteedTerminalAccess: guaranteed,
        },
      },
    });
    if (stopped)
      expect(allocation).toMatchObject({
        evidence: {
          hq: { expectedAgendaLoss: { numerator: 0, denominator: 1 } },
        },
      });
    const old = allocateCorpCentralDefenseFromAiFacts({
      input: { ...input, profileId: "corp-ai-v0.9-hard" },
    });
    if (old.status === "known")
      expect(old.evidence.hq).not.toHaveProperty("guaranteedTerminalAccess");
  },
);

it("reassesses the immediate HQ packet after each native transfer and preserves the new remote exposure", () => {
  const { s, banpei } = recoveryBoard();
  RealEngineFixtureBuilder.forState(s).withCorpIceOnServer("r1", 457);
  expect(validateGameState(s)).toMatchObject({ ok: true });
  const agendas = s.corp.hq.filter(
    (id) => s.cardInstances[id]!.definitionId === 417,
  );
  const transfer1 = play(s, read(s, "corp", "install_card", agendas[0], "r2"));
  const interim = allocateCorpCentralDefenseFromAiFacts({
    input: sideInput(transfer1),
  });
  expect(interim).toMatchObject({
    status: "known",
    evidence: { hq: { guaranteedTerminalAccess: false } },
  });
  const transfer2 = play(
    transfer1,
    read(transfer1, "corp", "install_card", agendas[1], "r1"),
  );
  const placed = play(
    transfer2,
    read(transfer2, "corp", "install_card", banpei, "r2"),
  );
  expect(placed.corp.credits).toBe(17);
  expect(placed.corp.clicks).toBe(0);
  const risk = sideInput(placed);
  expect(corpServerAgendaExposure(risk, "hq")).toMatchObject({
    maximumPoints: 0,
  });
  expect(corpServerAgendaExposure(risk, "r1")).toMatchObject({
    maximumPoints: 3,
  });
  expect(corpServerAgendaExposure(risk, "r2")).toMatchObject({
    maximumPoints: 3,
  });
  verifyReplay(s, placed);
  let direct = play(s, read(s, "corp", "gain_credit"));
  direct = play(direct, read(direct, "corp", "install_card", banpei, "hq"));
  direct = play(direct, read(direct, "corp", "gain_credit"));
  const current = allocateCorpCentralDefenseFromAiFacts({
    input: sideInput(direct),
  });
  expect(current).toMatchObject({
    status: "known",
    evidence: {
      hq: { guaranteedTerminalAccess: true, accessibleCardCount: 3 },
    },
  });
  verifyReplay(s, direct);
});

it("charges the persistent Data Wall on two real runs after the first uses the remaining recurring credit", () => {
  const variant = standardSnapshot("standard_runner_rd_express", 523, {
    from: 252,
    to: 233,
  });
  let s = createGameAfterSetup({
    matchId: "meister-trq20-two-runs",
    seed: "meister-trq20-two-runs",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(trq),
    runnerDeck: buildEngineDeck(variant),
  });
  s = play(s, read(s, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(19)
    .withRunnerCredits(5)
    .withCorpIceOnServer("rd", 449)
    .withRunnerProgramInstalled(233)
    .withRunnerProgramInstalled(283);
  s.runner.memoryUsed = 2;
  moveCopies(s, 351, 2, "rig");
  const top = s.corp.rd
    .filter(
      (id) =>
        planningCardByDefinitionId(s.cardInstances[id]!.definitionId)
          ?.cardType === "ice",
    )
    .slice(0, 3);
  expect(top).toHaveLength(3);
  s.corp.rd = [...top, ...s.corp.rd.filter((id) => !top.includes(id))];
  s = play(s, read(s, "corp", "end_turn"));
  const pool = s.runner.rig.programs.find(
    (id) => s.cardInstances[id]!.definitionId === 283,
  )!;
  s.cardInstances[pool]!.counters = { bit: 1 };
  const initial = s;
  const ice = s.corp.servers.find((x) => x.id === "rd")!.ice[0]!;
  for (let n = 0; n < 2; n++) {
    s = play(s, read(s, "runner", "start_run", undefined, "rd"));
    if (n === 0) s = play(s, read(s, "corp", "rez_ice", ice));
    s = passCorpApproachRezWindowIfOpen(s);
    s = breakCurrentSubroutine(s, 233, 0);
    expect(s.runner.credits).toBe(n === 0 ? 5 : 4);
    expect(s.cardInstances[pool]!.counters?.bit ?? 0).toBe(0);
    for (let i = 0; i < 20 && s.run; i++) {
      const a = getLegalActions(s, s.activeSide).find((a) =>
        [
          "continue_run",
          "access_card",
          "decline_trash",
          "decline_rez",
        ].includes(a.type),
      );
      if (!a)
        throw Error(
          `run continuation ${s.timingPoint}: ${getLegalActions(s, s.activeSide)
            .map((a) => a.type)
            .join(",")}`,
        );
      s = play(s, a);
    }
    expect(s.run).toBeUndefined();
  }
  expect(s.corp.credits).toBe(18);
  verifyReplay(initial, s);
});
