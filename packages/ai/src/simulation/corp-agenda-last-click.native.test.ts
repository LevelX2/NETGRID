import { validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { corpScorelineFeasibilityForDecisionInput } from "../runtime/corp-scoreline-feasibility";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { agendaLastClick } from "./corp-agenda-last-click";
import { compare, setup } from "./corp-draw-income.test-support";
import { requireCorpDomain } from "./corp-ice-competition";
import { simulationEngineRuntimeOptions } from "./engine-selection";

const wall = 450,
  staticWall = 491,
  experts = 502;
function decide(state: GameState) {
  expect(validateGameState(state).ok).toBe(true);
  const input = nativeInput(state, "corp");
  const probe: CorpAgendaProbe = { strategy: {} };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: probe,
  });
  const action = offered(
    state,
    "corp",
    (a) => a.actionId === decision.actionId,
  );
  return { action, probe };
}

function install(state: GameState, source: string, server: string) {
  return offered(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === server,
  );
}

// The score planner checks reachability across the whole deck. The tiny
// economy-only fixture can fund this agenda, yet can never win on points.
it.each([
  { open: "hq", winnable: true },
  { open: "rd", winnable: true },
  { open: null, winnable: true },
  { open: null, winnable: false },
] as const)(
  "traces both clicks with exposed central $open and scoreline feasibility $winnable",
  ({ open, winnable }) => {
    const { state } = setup(winnable ? 411 : 507, 2, 6, 2, [
      wall,
      staticWall,
      473,
    ]);
    RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer(open === "hq" ? "archives" : "hq", staticWall)
      .withRezzedCorpIceOnServer(open === "rd" ? "archives" : "rd", 473);
    expect(
      corpScorelineFeasibilityForDecisionInput(nativeInput(state, "corp")),
    ).toMatchObject({
      feasible: winnable,
      maxReachablePoints: winnable ? 8 : 2,
    });
    const [agenda, ice] = state.corp.hq;
    const place = install(state, agenda!, "new_remote");
    const prepare = install(state, ice!, "new_remote");
    const direct = compare(state).financing.direct;
    const [check] = direct.lastClick;
    expect(check).toMatchObject({ status: "can_protect" });
    expect(check!.protectedAfter).toHaveLength(1);
    expect(check!.withoutExposedPoints).toHaveLength(open === "rd" ? 0 : 1);
    const forward = direct.options[check!.protectedAfter[0]!]!;
    const reverse = direct.options.find(
      (o) => o.steps?.map((s) => s.kind).join("/") === "ice/agenda",
    );
    expect(forward.steps?.map((s) => s.kind)).toEqual(["agenda", "ice"]);
    expect(forward.price).toMatchObject({
      reserve: 4,
      balance: 0,
      attack: { rez: 2 },
      targetAccess: { numerator: 0 },
    });
    expect(reverse?.price).toEqual(forward.price);
    releaseAiMatchRuntime(state.matchId);
    try {
      const { action, probe } = decide(state);
      const d = requireCorpDomain(probe.strategy!);
      expect(d.admission.excluded).toContainEqual(
        expect.objectContaining({
          actionId: place.actionId,
          owner: "corp.score_agenda",
          reason: "corp_score_protection_required:new_remote",
        }),
      );
      expect(d.search.heads.some((h) => h.actionId === place.actionId)).toBe(
        false,
      );
      expect(d.protection).toContainEqual(
        expect.objectContaining({
          actionId: prepare.actionId,
          purpose: "score",
          funded: true,
          effect: "satisfied",
          preserves: true,
        }),
      );
      if (open)
        expect(d.band.decision).toMatchObject({
          scoreAction: prepare.actionId,
          score: "P4",
          defense: "P3",
          centralTarget: open,
          reason: "priority",
        });
      else expect(d.band).toMatchObject({ kind: "score", priority: "P4" });
      expect(
        d.search.heads.some(
          (h) => h.actionId === prepare.actionId && h.searched,
        ),
      ).toBe(!open);
      expect(action.actionId).toBe(
        open ? install(state, ice!, open).actionId : prepare.actionId,
      );

      if (open) {
        // Follow the regular choice first. Price its actual second click
        // with the same agenda reserve as the bypassed remote construction.
        const center = apply(state, action);
        const cash = decide(center).action;
        expect(cash.type).toBe("gain_credit");
        const end = apply(center, cash);
        expect(end.corp).toMatchObject({ credits: 7, clicks: 0 });
        assertReplay(state, end);
        const control = compare(center).financing.direct.options.find(
          (o) => o.steps?.length === 1 && o.steps[0]!.kind === "credit",
        );
        expect(control?.price).toMatchObject({
          at: "hq",
          reserve: 4,
          balance: 1,
          total: 1,
          attack: { rez: 2, maximum: 0, terminal: false },
        });
        expect(forward.price).toMatchObject({
          total: open === "hq" ? 8 : -31,
          attack: { maximum: open === "hq" ? 0 : 6, terminal: false },
        });
        if (open === "rd") {
          const wait = direct.options.find(
            (o) => o.steps?.map((s) => s.kind).join("/") === "ice/credit",
          );
          // At this point the ICE is already on the remote. Installing
          // behind it leaves exactly the same R&D exposure as taking cash.
          expect(wait?.price).toMatchObject({
            total: -37,
            attack: { maximum: 6, exposure: 3, terminal: false },
          });
          expect(forward.price).toMatchObject({ attack: { exposure: 3 } });
        }
        // Start a separate control from the legal, unselected ICE offer.
        releaseAiMatchRuntime(state.matchId);
      }
      const after = apply(state, prepare);
      const site = after.corp.servers.find((s) => s.ice.includes(ice!))!;
      const { action: next, probe: follow } = decide(after);
      const atFort = install(after, agenda!, site.id);
      if (winnable) {
        expect(next.actionId).toBe(atFort.actionId);
        if (open === "rd") {
          // The two branches above have identical R&D exposure. Once ICE
          // is in place, custody can be safe even without a scoring quote.
          const last = requireCorpDomain(follow.strategy!);
          expect(last.final).toContainEqual(
            expect.objectContaining({
              agenda,
              fort: site.id,
              feasible: true,
              protection: expect.objectContaining({ funded: true }),
              disposition: "corp_agenda_safekeeping",
            }),
          );
          expect(
            last.search.heads.some(
              (h) => h.actionId === atFort.actionId && h.searched,
            ),
          ).toBe(true);
        }
      } else {
        expect(next.type).toBe("gain_credit");
        const last = requireCorpDomain(follow.strategy!);
        expect(last.final).toContainEqual(
          expect.objectContaining({
            agenda,
            fort: site.id,
            feasible: false,
            protection: expect.objectContaining({ funded: true }),
            disposition: "corp_engine_certified_mature_remote_score_install",
          }),
        );
        expect(
          last.search.heads.some((h) => h.actionId === atFort.actionId),
        ).toBe(false);
      }
      const end = apply(after, next);
      expect(end.corp.clicks).toBe(0);
      expect(validateGameState(end).ok).toBe(true);
      assertReplay(state, end);
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

it("separates immediate rez, protected scoring, and a missing or unresolved last click", () => {
  const direct = compare(setup(507, 2, 5, 2, [wall]).state).financing.direct;
  const [check] = direct.lastClick;
  expect(check).toMatchObject({ status: "unprotected", protectedAfter: [] });
  const i = check!.followUps.find(
    (i) => direct.options[i]!.steps?.at(-1)?.kind === "ice",
  )!;
  expect(direct.options[i]).toMatchObject({
    canHold: true,
    protection: { funded: false, shortBy: 1 },
  });
  expect(
    compare(setup(507, 2, 6, 1, [wall]).state).financing.direct.lastClick,
  ).toEqual([]);
  const options = direct.options.map((o, index) =>
    index === i
      ? {
          ...o,
          price: { status: "open" as const, reason: "runner_window" },
        }
      : o,
  );
  expect(
    agendaLastClick(options, { numerator: 0, denominator: 1 })[0]?.status,
  ).toBe("open");
});

it.each([
  [7, "already_protected", ["credit", "operation"]],
  [6, "can_protect", ["credit", "operation"]],
  [5, "can_protect", ["operation"]],
  [4, "can_protect", ["operation"]],
  [3, "unprotected", []],
] as const)(
  "checks income against an existing wall at %i credits",
  (credits, status, actions) => {
    const { state } = setup(411, 2, credits, 2, [staticWall, experts, 473]);
    RealEngineFixtureBuilder.forState(state)
      .withCorpIceOnServer("r1", staticWall)
      .withRezzedCorpIceOnServer("rd", 473);
    const agenda = state.corp.hq[0]!;
    const { direct } = compare(state, undefined, {
      agenda,
      target: "r1",
    }).financing;
    const [check] = direct.lastClick;
    expect(check!.status).toBe(status);
    expect(
      check!.withoutExposedPoints
        .map((i) => direct.options[i]!.steps?.at(-1)?.kind)
        .sort(),
    ).toEqual(actions);
    // Safekeeping is a different objective. It can admit a guarded agenda
    // even when a full scoring reserve cannot be restored by any one action.
    releaseAiMatchRuntime(state.matchId);
    try {
      const { probe } = decide(state);
      const d = requireCorpDomain(probe.strategy!);
      const place = install(state, agenda, "r1");
      expect(
        d.search.heads.some((h) => h.actionId === place.actionId && h.searched),
      ).toBe(true);
      if (credits === 3)
        expect(d.final).toContainEqual(
          expect.objectContaining({
            agenda,
            fort: "r1",
            feasible: true,
            disposition: "corp_agenda_safekeeping",
          }),
        );
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);
