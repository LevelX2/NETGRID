import { describe, expect, it } from "vitest";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  breakCurrentSubroutine,
  moveRunnerCardToGrip,
  moveCorpCardCopyToHq,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  patienceCorpDeck,
  patienceRunnerDeck,
} from "../../test-fixtures/patience-fixture";
import {
  corpIcePostInstallRezProjectionPayload,
  projectCorpIceRezCostAfterInstall,
  projectInstalledCorpIceRezCost,
} from "./corp-rez-cost";

const ETR_ICE = 491;
const REMOTE_AGENDA = 408;
type Site = "rd" | "new_remote";
type Concrete = "rd" | `r${number}`;
function offer(
  s: GameState,
  side: "corp" | "runner",
  is: (a: LegalAction) => boolean,
): LegalAction {
  const x = getLegalActions(s, side).find(is);
  if (!x) throw Error(`native_ice:no_offer:${s.timingPoint}:${side}`);
  expect(x.expiresAtStateVersion).toBe(s.stateVersion);
  return x;
}
function apply(s: GameState, a: LegalAction) {
  expect(getLegalActions(s, a.side)).toContainEqual(a);
  const x = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!x.ok) throw Error(`native_ice:${x.error.code}:${x.error.message}`);
  expect(hashState(x.state)).toBe(x.stateHash);
  return x.state;
}
function initial(
  site: Site,
  credits: number,
  breaker: boolean,
  spendElsewhere: boolean,
) {
  let s = createGameAfterSetup({
    seed: `bound-native-protection-${site}`,
    corpDeck: {
      ...patienceCorpDeck,
      cards: [
        ...patienceCorpDeck.cards.map((x) =>
          x.id === ETR_ICE ? { ...x, quantity: x.quantity + 1 } : x,
        ),
        ...(site === "new_remote" ? [{ id: REMOTE_AGENDA, quantity: 1 }] : []),
      ],
    },
    runnerDeck: breaker
      ? {
          ...patienceRunnerDeck,
          cards: [...patienceRunnerDeck.cards, { id: 35, quantity: 1 }],
        }
      : patienceRunnerDeck,
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  if (site === "rd") putCorpIceOnServer(s, "rd", 456);
  if (spendElsewhere) putCorpIceOnServer(s, "hq", 449);
  if (breaker) {
    s.runner.credits = 12;
    moveRunnerCardToGrip(s, 35);
  }
  const card = moveCorpCardToHq(s, ETR_ICE);
  const other =
    s.corp.hq.find(
      (id) => id !== card && s.cardInstances[id]?.definitionId === ETR_ICE,
    ) ?? moveCorpCardCopyToHq(s, ETR_ICE);
  const agenda =
    site === "new_remote" ? moveCorpCardToHq(s, REMOTE_AGENDA) : undefined;
  // Remove unrelated discards from the controlled opening without changing
  // the measured transition. Both tested copies stay in HQ.
  while (s.corp.hq.length > 5) {
    const extra = [...s.corp.hq]
      .reverse()
      .find((id) => id !== card && id !== other && id !== agenda)!;
    s.corp.hq = s.corp.hq.filter((id) => id !== extra);
    s.corp.rd.push(extra);
    s.cardInstances[extra]!.zone = { side: "corp", zone: "rd" };
  }
  // Controlled fixture only. No assignments occur after replay origin.
  s.corp.credits = credits;
  expect(validateGameState(s)).toMatchObject({ ok: true });
  return { s, card, other, agenda };
}
const locate = (s: GameState, card: CardInstanceId, site: Site | "hq") =>
  offer(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === card &&
      a.payload?.serverId === site,
  );
const creditCost = (a: LegalAction) =>
  a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);

function checkQuote(
  s: GameState,
  a: LegalAction,
  card: CardInstanceId,
  site: Site | "hq",
) {
  const q = projectCorpIceRezCostAfterInstall(s, card, site);
  if (!q?.complete || q.costKind !== "fixed")
    throw Error("native_ice:no_exact_cost");
  expect(a.payload).toMatchObject(corpIcePostInstallRezProjectionPayload(q));
  expect(q).toMatchObject({
    cardId: card,
    targetServerId: site,
    expiresAtStateVersion: s.stateVersion,
    complete: true,
  });
  return q;
}

function progress(s: GameState) {
  let current = s;
  for (let i = 0; i < 16 && current.run; i++) {
    const actions = getLegalActions(current, current.activeSide);
    // Execute only the first actual access, never choose its disposition.
    const access = actions.find((a) => a.type === "access_card");
    if (access)
      return { state: apply(current, access), status: "access" as const };
    const a = actions.find(
      (a) => a.type === "decline_rez" || a.type === "continue_run",
    );
    if (!a)
      throw Error(
        `native_ice:unexpected_window:${current.timingPoint}:${actions.map((a) => a.type)}`,
      );
    current = apply(current, a);
  }
  expect(current.run).toBeUndefined();
  // A server without a root may finish successfully with no access offer.
  const success = current.eventLog
    .slice(s.eventLog.length)
    .some((e) => e.publicPayload.runSuccessful === true);
  return {
    state: current,
    status: success ? ("success_without_access" as const) : ("ended" as const),
  };
}
function verifiedReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(after));
}

function measure(
  site: Site,
  credits: number,
  breaker = false,
  spendElsewhere = false,
) {
  const {
    s: before,
    card,
    other,
    agenda,
  } = initial(site, credits, breaker, spendElsewhere);
  const a = locate(before, card, site);
  const q = checkQuote(before, a, card, site);
  const otherQ = checkQuote(before, locate(before, other, site), other, site);
  const differentSite = checkQuote(
    before,
    locate(before, card, "hq"),
    card,
    "hq",
  );
  expect(otherQ.cardId).not.toBe(q.cardId);
  expect(differentSite.targetServerId).not.toBe(q.targetServerId);
  const forecast = createCorpTurnForecast(before).start(a.actionId);
  if (!forecast.known) throw Error(`native_ice:${forecast.reason}`);
  const afterInstall = apply(before, a);
  expect(afterInstall.corp.credits).toBe(forecast.view.own.credits);
  expect(afterInstall.corp.credits).toBe(credits - creditCost(a));
  expect(afterInstall.corp.clicks).toBe(before.corp.clicks - 1);
  const concrete = q.projectedServerId as Concrete;
  const fort = afterInstall.corp.servers.find((s) => s.id === concrete)!;
  expect(fort?.ice).toContain(card);
  expect(fort.ice).not.toContain(other);
  expect(afterInstall.cardInstances[card]?.rezzed).toBe(false);
  const stale = applyAction(afterInstall, {
    matchId: afterInstall.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: q.expiresAtStateVersion,
  });
  expect(stale).toMatchObject({
    ok: false,
    error: { code: "ERR_STALE_STATE" },
  });
  const fresh = projectInstalledCorpIceRezCost(afterInstall, card);
  expect(fresh).toMatchObject({
    cardId: card,
    expiresAtStateVersion: afterInstall.stateVersion,
    complete: true,
    finalCredits: q.finalCredits,
  });
  const earlyAction = getLegalActions(afterInstall, "corp").find(
    (x) => x.type === "rez_ice" && x.source === card,
  );
  expect(earlyAction).toBeUndefined();
  let afterSpend = afterInstall,
    otherPaid = 0;
  if (agenda) {
    const attach = offer(
      afterSpend,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === concrete,
    );
    expect(creditCost(attach)).toBe(0);
    afterSpend = apply(afterSpend, attach);
    expect(
      afterSpend.corp.servers.find((s) => s.id === concrete)?.root,
    ).toContain(agenda);
  }
  if (spendElsewhere) {
    const extra = locate(afterSpend, other, "hq");
    otherPaid = creditCost(extra);
    afterSpend = apply(afterSpend, extra);
    expect(otherPaid).toBe(1);
    expect(afterSpend.corp.credits).toBe(afterInstall.corp.credits - otherPaid);
  }
  let runner = toRunnerTurnFromCorpMain(afterSpend);
  // Controlled fixture choice; live installation is still a native action.
  if (breaker) {
    // Put the breaker in grip before the replay origin, not after any move.
    const id = before.runner.grip.find(
      (id) => before.cardInstances[id]?.definitionId === 35,
    )!;
    runner = apply(
      runner,
      offer(
        runner,
        "runner",
        (x) => x.type === "install_card" && x.source === id,
      ),
    );
  }
  const approach = apply(
    runner,
    offer(
      runner,
      "runner",
      (x) => x.type === "start_run" && x.payload?.serverId === concrete,
    ),
  );
  expect(approach.run?.attackedServerId).toBe(concrete);
  expect(approach.run?.approachedIceId).toBe(card);
  const rez = getLegalActions(approach, "corp").find(
    (x) => x.type === "rez_ice" && x.source === card,
  );
  const approachQuote = projectInstalledCorpIceRezCost(approach, card);
  expect(approachQuote).toMatchObject({
    cardId: card,
    expiresAtStateVersion: approach.stateVersion,
    complete: true,
    finalCredits: q.finalCredits,
  });
  expect(
    approach.eventLog
      .slice(afterInstall.eventLog.length)
      .some((e) => e.type === "access_card"),
  ).toBe(false);
  if (rez) {
    expect(creditCost(rez)).toBe(q.finalCredits);
    const rezzed = apply(approach, rez);
    expect(rezzed.cardInstances[card]?.rezzed).toBe(true);
    expect(rezzed.cardInstances[other]?.rezzed).toBe(false);
    expect(rezzed.corp.credits).toBe(0);
    expect(approach.corp.credits - rezzed.corp.credits).toBe(3);
    expect(rezzed.runner.credits).toBe(approach.runner.credits);
    let after = rezzed;
    if (breaker) {
      if (after.timingPoint === "run.jack_out_window")
        after = apply(
          after,
          offer(after, "runner", (x) => x.type === "continue_run"),
        );
      after = breakCurrentSubroutine(after, 35, 0);
    }
    const end = progress(after);
    expect(end.status).toBe(breaker ? "access" : "ended");
    expect(
      end.state.eventLog
        .slice(approach.eventLog.length)
        .some((e) => e.type === "access_card"),
    ).toBe(breaker);
    verifiedReplay(before, end.state);
    return {
      install: creditCost(a),
      quotedRez: q.finalCredits,
      concrete,
      rez: true,
      afterInstall: afterInstall.corp.credits,
      installVersion: afterInstall.stateVersion,
      firstRezVersion: approach.stateVersion,
      outcomeVersion: end.state.stateVersion,
      otherPaid,
      status: end.status,
      endHash: hashState(end.state),
    };
  }
  expect(approach.corp.credits).toBe(q.finalCredits - 1);
  const declined = apply(
    approach,
    offer(approach, "corp", (x) => x.type === "decline_rez"),
  );
  expect(declined.corp.credits).toBe(approach.corp.credits);
  expect(declined.runner.credits).toBe(approach.runner.credits);
  const end = progress(declined);
  expect(end.status).toBe("access");
  expect(end.state.cardInstances[card]?.rezzed).toBe(false);
  verifiedReplay(before, end.state);
  return {
    install: creditCost(a),
    quotedRez: q.finalCredits,
    concrete,
    rez: false,
    afterInstall: afterInstall.corp.credits,
    installVersion: afterInstall.stateVersion,
    firstRezVersion: approach.stateVersion,
    outcomeVersion: end.state.stateVersion,
    otherPaid,
    status: end.status,
    endHash: hashState(end.state),
  };
}
describe("native bound ICE installation and rez evidence", () => {
  it.each([
    { site: "rd" as const, credits: 3, install: 1, remaining: 2, rez: false },
    { site: "rd" as const, credits: 4, install: 1, remaining: 3, rez: true },
    {
      site: "new_remote" as const,
      credits: 2,
      install: 0,
      remaining: 2,
      rez: false,
    },
    {
      site: "new_remote" as const,
      credits: 3,
      install: 0,
      remaining: 3,
      rez: true,
    },
  ])("quotes and pays $site with $credits credits", (c) => {
    const report = measure(c.site, c.credits);
    expect(report).toMatchObject({
      install: c.install,
      quotedRez: 3,
      afterInstall: c.remaining,
      rez: c.rez,
    });
    if (c.site === "new_remote") expect(report.concrete).toMatch(/^r[1-9]/);
    if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
      console.log(JSON.stringify({ kind: "bound_ice", ...c, ...report }));
  });
  it("uses the same credits only once after an intervening native installation", () => {
    const r = measure("rd", 4, false, true);
    expect(r).toMatchObject({
      install: 1,
      afterInstall: 3,
      otherPaid: 1,
      rez: false,
      status: "access",
    });
    if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
      console.log(JSON.stringify({ kind: "paid_elsewhere", ...r }));
  });
  it("distinguishes a paid rez from denying access when the Runner can break it", () => {
    const r = measure("rd", 4, true);
    expect(r).toMatchObject({ rez: true, status: "access" });
    if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
      console.log(JSON.stringify({ kind: "paid_but_broken", ...r }));
  });
});
