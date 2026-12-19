import "./strength-protection.test-support";
import { cardSpec as helix } from "../../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec";
import { afterEach, describe, it, expect } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  removeEverywhere,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { validateCorpIceRezPaymentQuote } from "../../../packages/ai/src/actions/corp-ice-rez-payment-facts";
import { currentDefenseIceRezPayment } from "../../../packages/ai/src/corp/defense/ice-rez-payment-current";
import { payMaintenanceEntryCost } from "../../../packages/engine/src/mechanics/maintenance-state";
import {
  fortFixture,
  encounter,
  apply,
  offered,
  assertReplay,
} from "./fixture";
import type { GameState, Side } from "../../../packages/shared/src/index";

afterEach(resetResidentPlanPortfolioMemory);
function input(s: GameState, side: Side) {
  const cards = new Map<number, number>();
  for (const c of Object.values(s.cardInstances))
    if (
      c.owner === side &&
      CARD_DEFINITIONS.find((d) => d.id === c.definitionId)?.type !== "identity"
    )
      cards.set(c.definitionId, (cards.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `${side}-ai-v1.4.2-normal`,
    decisionId: `fort-${side}-${s.stateVersion}`,
    actionNumber: s.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: `fort-${side}`,
      side,
      cards: [...cards].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function decide(s: GameState, side: Side) {
  const actor = input(s, side),
    decision = chooseAiAction(actor),
    p = decision.decisionDebug!.planFirstDecision!,
    a = actor.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(p.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: s.stateVersion,
    planInstanceId: p.selectedStep!.planInstanceId,
    stepId: p.selectedStep!.stepId,
  });
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return { actor, decision, plan: p, action: a, state: result.state };
}
function source(s: GameState, id: number, serverId = "hq") {
  if (id === 671) {
    const sid = putCorpRootInRemote(s, id);
    Object.assign(s.cardInstances[sid]!, { faceup: true, rezzed: true });
    return sid;
  }
  const c = Object.values(s.cardInstances).find((c) => c.definitionId === id)!;
  removeEverywhere(s, c.instanceId);
  s.corp.servers.find((x) => x.id === serverId)!.root.push(c.instanceId);
  Object.assign(c, {
    zone: { side: "corp", zone: "serverRoot", serverId },
    faceup: true,
    rezzed: true,
  });
  return c.instanceId;
}

describe("normal fort mechanics through current native owners", () => {
  it("rejects donor/source/price drift in the current payment reader", () => {
    const f = fortFixture([]),
      relay = source(f.state, 671),
      donor = putCorpIceOnServer(f.state, "rd", 491);
    Object.assign(f.state.cardInstances[donor]!, {
      rezzed: true,
      faceup: true,
    });
    f.state.corp.credits = 3;
    const s = apply(
        f.state,
        offered(
          f.state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      ),
      actor = input(s, "corp"),
      a = actor.legalActions.find(
        (a) => a.corpIceRezPaymentQuote?.derezDiscount,
      )!;
    for (const change of ["source", "donor"]) {
      const copy = structuredClone(actor),
        id = change === "source" ? relay : donor,
        c = copy.playerView.servers
          .flatMap((s) => [...s.root, ...s.ice])
          .find((c) => c.instanceId === id)!;
      c.maintenance = true;
      expect(currentDefenseIceRezPayment(copy, a)).toBeUndefined();
    }
    const missing = structuredClone(a);
    missing.costs = missing.costs.filter((c) => !c.derezCardId);
    expect(validateCorpIceRezPaymentQuote(missing)).toBeUndefined();
    const price = structuredClone(a);
    price.corpIceRezPaymentQuote!.creditCost++;
    expect(validateCorpIceRezPaymentQuote(price)).toBeUndefined();
  });

  it("preserves operational state when an ordinary current Defense route is already funded", () => {
    const f = fortFixture([]),
      relay = source(f.state, 671),
      donor = putCorpIceOnServer(f.state, "rd", 491);
    Object.assign(f.state.cardInstances[donor]!, {
      rezzed: true,
      faceup: true,
    });
    f.state.corp.credits = 10;
    const before = structuredClone(f.state),
      s = apply(
        f.state,
        offered(
          f.state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      ),
      d = decide(s, "corp");
    expect(d.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(d.action.type).toBe("rez_ice");
    expect(d.action.corpIceRezPaymentQuote?.derezDiscount).toBeUndefined();
    expect(d.state.cardInstances[relay]!.maintenance).toBeUndefined();
    expect(d.state.cardInstances[donor]!.rezzed).toBe(true);
    assertReplay(before, d.state);
  });

  it("restores current Corp income through Economy, without granting a future payout", () => {
    const padding = CARD_DEFINITIONS.filter(
      (c) => c.side === "corp" && c.type === "operation" && (c.cost ?? 0) > 3,
    )
      .slice(0, 5)
      .map((c) => c.id);
    const f = fortFixture([], 670, padding),
      s = f.corpMainState,
      relay = source(s, 671);
    payMaintenanceEntryCost(s, relay);
    s.corp.credits = 3;
    s.cardInstances[f.ice]!.rezzed = true;
    s.cardInstances[f.ice]!.faceup = true;
    const rd = putCorpIceOnServer(s, "rd", 491);
    Object.assign(s.cardInstances[rd]!, { rezzed: true, faceup: true });
    for (const id of [...s.corp.hq]) {
      removeEverywhere(s, id);
      s.corp.rd.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    for (const def of padding) {
      const c = Object.values(s.cardInstances).find(
        (c) => c.definitionId === def,
      )!;
      removeEverywhere(s, c.instanceId);
      s.corp.hq.push(c.instanceId);
      c.zone = { side: "corp", zone: "hq" };
    }
    const before = structuredClone(s),
      actor = input(s, "corp"),
      repair = actor.legalActions.find(
        (a) => a.type === "repair_card" && a.source === relay,
      )!;
    expect(repair.maintenanceIncomeRepairQuote).toMatchObject({
      side: "corp",
      currentCost: {
        clicks: 1,
        credits: helix.engine.maintenance.repair.credits,
      },
      restoredIncome: {
        creditedGain: helix.engine.abilities[0]!.effects[0]!.amount,
      },
      futureActivations: "require_fresh_engine_offer",
    });
    const d = decide(s, "corp");
    expect(
      d.plan.selectedPlan?.moduleId,
      JSON.stringify({ p: d.plan.selectedPlan, a: d.action }),
    ).toBe("corp.economy");
    expect(d.action.actionId).toBe(repair.actionId);
    expect(d.state.corp.credits).toBe(
      before.corp.credits - helix.engine.maintenance.repair.credits,
    );
    expect(d.state.cardInstances[relay]!.maintenance).toBeUndefined();
    assertReplay(before, d.state);
  });

  it("uses the actual Defense plan/step/route to pay an otherwise unaffordable ICE rez", () => {
    const f = fortFixture([]),
      relay = source(f.state, 671, "archives"),
      donor = putCorpIceOnServer(f.state, "rd", 491);
    Object.assign(f.state.cardInstances[donor]!, {
      rezzed: true,
      faceup: true,
    });
    f.state.corp.credits = 3;
    const before = structuredClone(f.state),
      s = apply(
        f.state,
        offered(
          f.state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      ),
      a = getLegalActions(s, "corp").find(
        (a) =>
          a.type === "rez_ice" && a.payload?.iceRezDerezSourceCardId === relay,
      )!;
    expect(
      currentDefenseIceRezPayment(input(s, "corp"), a)?.regularCredits,
    ).toBe(3);
    const d = decide(s, "corp");
    expect(d.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(d.action.actionId).toBe(a.actionId);
    expect(d.state.cardInstances[relay]!.maintenance).toBe(true);
    expect(d.state.cardInstances[donor]!.rezzed).toBe(false);
    assertReplay(before, d.state);
  });
  it("uses actual current strength denial through the existing Defense owner", () => {
    const clown = CARD_DEFINITIONS.find((c) => c.title === "Clown")!,
      breaker = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!,
      wall = CARD_DEFINITIONS.find((c) => c.title === "Wall of Static")!,
      f = fortFixture([clown.id, breaker.id], wall.id),
      anchor = source(f.state, 672);
    f.state.runner.credits = 1;
    const before = structuredClone(f.state),
      s = encounter(f),
      d = decide(s, "corp");
    expect(d.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(d.action.source).toBe(anchor);
    expect(d.action.type).toBe("activated_card_ability");
    expect(d.state.corp.archives).toContain(anchor);
    assertReplay(before, d.state);
  });
  it("evaluates the dynamic tax run through the ordinary Runner run owner", () => {
    const f = fortFixture([629, 630, 631, 664, 665]),
      donor = putCorpIceOnServer(f.state, "rd", 491);
    Object.assign(f.state.cardInstances[donor]!, {
      rezzed: true,
      faceup: true,
    });
    for (const id of [...f.state.runner.grip])
      if (id !== f.event) {
        removeEverywhere(f.state, id);
        f.state.runner.stack.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    for (const c of Object.values(f.state.cardInstances).filter(
      (c) =>
        [664, 665].includes(c.definitionId) && !f.ids.includes(c.instanceId),
    )) {
      removeEverywhere(f.state, c.instanceId);
      f.state.runner.grip.push(c.instanceId);
      c.zone = { side: "runner", zone: "grip" };
    }
    const agenda = Object.values(f.state.cardInstances).find(
      (c) =>
        CARD_DEFINITIONS.find((d) => d.id === c.definitionId)?.type ===
        "agenda",
    )!;
    putCorpRootInRemote(f.state, agenda.definitionId);
    agenda.faceup = true;
    f.state.corp.servers.find((s) => s.id === "hq")!.ice = [];
    f.state.corp.servers.find((s) => s.id === "r1")!.ice.push(f.ice);
    f.state.cardInstances[f.ice]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "r1",
    };
    f.state.runner.credits = 30;
    f.state.runner.clicks = 1;
    f.before = structuredClone(f.state);
    const d = decide(f.state, "runner");
    expect(d.plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    expect(d.action.type).toBe("play_event");
    expect(d.action.source).toBe(f.event);
    expect(d.state.run?.corpRezCostSurcharge).toMatchObject({
      kind: "per_other_fort_with_rezzed_ice",
      amountPerFort: 1,
    });
    assertReplay(f.before, d.state);
  });
});
