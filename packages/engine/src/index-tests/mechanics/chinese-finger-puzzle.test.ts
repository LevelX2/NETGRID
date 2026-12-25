import { describe, expect, it } from "vitest";
import { publicInstallationOf } from "../../game/state/public-installation";
import { addAllAtOnceGripCard } from "../../test-fixtures/all-at-once-fixture";
import { getLegalActions, getPlayerView, applyAction } from "../../index";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { visibleCorpIceRezResourceExchangeQuote } from "../../game/view/visible-rez-resource-exchange-quote";
import { visibleCurrentIceBreakExchange } from "../../game/view/visible-runner-break-exchange";
import {
  encounterIce,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture as sourceFixture,
  temporaryFixture as sourceTemporaryFixture,
  strengthCounterCards,
  apply,
  offer,
  passed as passSource,
  target,
  response,
  assertReplay,
} from "../../../../../tests/chrysalid-matrix/chinese-finger-puzzle/fixture";
describe.each(strengthCounterCards)(
  "$title",
  ({
    definitionId,
    counterType,
    breakerId,
    breakerStrength,
    breakCreditCost,
    printedStrength,
    pumpBreakerId,
    incompatibleSubtype,
  }) => {
    const fixture = (programs: number[] = [breakerId, pumpBreakerId]) =>
      sourceFixture(programs, definitionId);
    const passed = (state: Parameters<typeof passSource>[0]) =>
      passSource(state, breakerId);
    const temporaryFixture = () => sourceTemporaryFixture(definitionId);

    it("quotes loaded counters and signed strength through the same actual rez and breaker exchange", () => {
      const f = fixture([breakerId]);
      let s = f.before;
      for (const countersAfter of [2, 4]) {
        s = apply(
          s,
          offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
        );
        const before = structuredClone(s);
        const visible = getPlayerView(s, "corp")
          .servers.find((server) => server.id === "rd")!
          .ice.find((card) => card.instanceId === f.ice)!;
        const quote = visibleCorpIceRezResourceExchangeQuote(s, f.ice, visible);
        expect(quote).toMatchObject({
          complete: true,
          runnerBreak: {
            breakerDefinitionId: breakerId,
            requiredCredits: breakCreditCost,
            pumpCredits: 0,
          },
        });
        // The existing independent caller parameters still apply after lifecycle loading.
        for (const subroutineCount of [0, -1])
          expect(
            visibleCorpIceRezResourceExchangeQuote(s, f.ice, visible, {
              hardEndTheRunSubroutineCountAfterRez: subroutineCount,
            }),
          ).toMatchObject({
            complete: false,
            reason: "no_hard_end_the_run_subroutine",
          });
        for (const subroutineCount of [1, 2]) {
          expect(
            visibleCorpIceRezResourceExchangeQuote(s, f.ice, visible, {
              hardEndTheRunSubroutineCountAfterRez: subroutineCount,
            }),
          ).toMatchObject({
            complete: true,
            hardEndTheRunSubroutineCount: subroutineCount,
            runnerBreak: { requiredCredits: subroutineCount * breakCreditCost },
          });
          expect(
            visibleCorpIceRezResourceExchangeQuote(s, f.ice, visible, {
              hardEndTheRunSubroutineCountAfterRez: subroutineCount,
              subtypesAfterRez: [incompatibleSubtype],
            }),
          ).toMatchObject({
            complete: true,
            hardEndTheRunSubroutineCount: subroutineCount,
            runnerBreakUnavailable: { reason: "no_visible_eligible_breaker" },
          });
        }
        expect(s).toEqual(before);
        s = apply(
          s,
          offer(s, "corp", "rez_ice", (a) => a.source === f.ice),
        );
        expect(s.run?.attackedServerId).toBe("rd");
        expect(s.run?.encounteredIceId).toBe(f.ice);
        expect(s.timingPoint).toBe("run.encounter_ice");
        expect(s.cardInstances[f.ice]!.counters?.[counterType]).toBe(
          countersAfter,
        );
        const actual = getPlayerView(s, "corp")
          .servers.find((server) => server.id === "rd")!
          .ice.find((card) => card.instanceId === f.ice)!;
        expect(actual.strength).toBe(printedStrength - countersAfter);
        expect({ ...quote, expiresAtStateVersion: s.stateVersion }).toEqual(
          visibleCurrentIceBreakExchange(
            s,
            f.ice,
            actual,
            actual.effectiveRunQuote!,
            1,
          ),
        );
        assertReplay(before, s);
        const broken = apply(
          s,
          offer(
            s,
            "runner",
            "break_subroutine",
            (a) =>
              a.payload?.breakerId ===
              s.runner.rig.programs.find(
                (id) => s.cardInstances[id]!.definitionId === breakerId,
              ),
          ),
        );
        expect(broken.run?.encounteredIceId).toBe(f.ice);
        expect(broken.runner.credits).toBe(s.runner.credits - breakCreditCost);
        expect(broken.run!.brokenSubroutineIndexes).toContain(0);
        assertReplay(s, broken);
        s = apply(s, offer(s, "runner", "continue_run")); // The unbroken routine ends this run.
        if (countersAfter === 2) derezInstalledCorpIce(s, f.ice);
      }
    });

    it("removes the last counter on an automatic pass without inventing a used breaker or payment", () => {
      const f = fixture();
      let s = apply(f.state, offer(f.state, "runner", "continue_run"));
      s.cardInstances[f.ice]!.counters = { [counterType]: 1 };
      const event = addAllAtOnceGripCard(s, 306, "puzzle-bypass");
      const before = structuredClone(s);
      s = apply(
        s,
        offer(
          s,
          "runner",
          "play_event",
          (a) => a.source === event && a.payload?.serverId === "rd",
        ),
      );
      if (s.activeSide === "corp")
        s = apply(s, offer(s, "corp", "decline_rez"));
      expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
      expect(s.strengthCounterTransfer).toBeUndefined();
      expect(
        s.runner.rig.programs.every(
          (id) => !s.cardInstances[id]!.counters?.[counterType],
        ),
      ).toBe(true);
      expect(s.eventLog.at(-1)!.publicPayload).toMatchObject({
        strengthCounterTransferStage: "no_target",
        strengthCounterSelfTrashed: true,
      });
      assertReplay(before, s);
    });
    it("does not simulate a rez for a temporary HQ encounter and trashes the empty source immediately", () => {
      const f = temporaryFixture();
      expect(f.state.cardInstances[f.ice]!.zone.zone).toBe("archives");
      expect(f.state.cardInstances[f.ice]!.counters?.[counterType] ?? 0).toBe(
        0,
      );
      expect(f.state.strengthCounterTransfer).toBeUndefined();
      expect(f.state.run?.encounteredIceId).not.toBe(f.ice);
      assertReplay(f.before, f.state);
    });
    it.each(["accept", "pay", "forgo"])(
      "resolves %s after the last source counter, retaining the selected used breaker and replay",
      (decision) => {
        const f = fixture();
        f.state.cardInstances[f.ice]!.counters = { [counterType]: 1 };
        const before = structuredClone(f.state);
        let s = passed(f.state);
        expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
        const actions = getLegalActions(s, "corp");
        expect(actions).toHaveLength(1);
        const id = actions[0]!.payload!.targetCardId as string;
        expect(s.cardInstances[id]!.definitionId).toBe(breakerId);
        s = target(s);
        const choices = getLegalActions(s, "runner");
        expect(new Set(choices.map((a) => a.actionId)).size).toBe(3);
        const credits = s.runner.credits,
          clicks = s.runner.clicks;
        const stale = choices.find((a) => a.payload?.decision === decision)!;
        expect(
          applyAction(s, {
            matchId: s.matchId,
            side: "runner",
            actionId: stale.actionId,
            clientKnownStateVersion: s.stateVersion - 1,
          }).ok,
        ).toBe(false);
        s = response(s, decision);
        expect(s.strengthCounterTransfer).toBeUndefined();
        expect(s.cardInstances[id]!.counters?.[counterType] ?? 0).toBe(
          decision === "accept" ? 1 : 0,
        );
        expect(s.runner.credits).toBe(credits - (decision === "pay" ? 3 : 0));
        expect(s.runner.clicks).toBe(clicks);
        if (decision === "forgo") {
          expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
          s = apply(s, offer(s, "runner", "jack_out"));
          expect(s.runner.clicks).toBe(clicks - 1);
          expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
        }
        expect(
          getPlayerView(s, "runner").own.rig?.find((c) => c.instanceId === id)
            ?.strength,
        ).toBe(breakerStrength - (decision === "accept" ? 1 : 0));
        assertReplay(before, s);
      },
    );
    it("adds two counters on every real rez, persists through derez and permits signed strength", () => {
      const f = fixture([]);
      expect(f.state.cardInstances[f.ice]!.counters?.[counterType]).toBe(2);
      expect(
        getPlayerView(f.state, "runner").run?.encounteredIce?.strength,
      ).toBe(printedStrength - 2);
      let s = apply(f.state, offer(f.state, "runner", "continue_run")); // unbroken end-the-run never passes
      expect(s.strengthCounterTransfer).toBeUndefined();
      expect(s.cardInstances[f.ice]!.counters?.[counterType]).toBe(2);
      derezInstalledCorpIce(s, f.ice);
      const before = structuredClone(s);
      s = apply(
        s,
        offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
      );
      s = apply(
        s,
        offer(s, "corp", "rez_ice", (a) => a.source === f.ice),
      );
      expect(s.cardInstances[f.ice]!.counters?.[counterType]).toBe(4);
      expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(
        printedStrength - 4,
      );
      assertReplay(before, s);
    });
    it("targets an actually pumped breaker without a break and forgets that use at the next encounter", () => {
      const f = fixture();
      const raptor = f.state.runner.rig.programs.find(
        (id) => f.state.cardInstances[id]!.definitionId === pumpBreakerId,
      )!;
      const before = structuredClone(f.state);
      let s = apply(
        f.state,
        offer(
          f.state,
          "runner",
          "pump_breaker",
          (a) => a.payload?.breakerId === raptor,
        ),
      );
      s = passed(s);
      expect(
        getLegalActions(s, "corp")
          .map((a) => a.payload?.targetDefinitionId)
          .sort(),
      ).toEqual([breakerId, pumpBreakerId].sort());
      expect(s.cardInstances[f.ice]!.counters?.[counterType]).toBe(1);
      expect(
        getPlayerView(s, "runner")
          .servers.find((server) => server.id === "rd")!
          .ice.find((c) => c.instanceId === publicInstallationOf(s, f.ice) && c.definitionId === definitionId)?.strength,
      ).toBe(printedStrength - 1);
      s = apply(
        s,
        offer(
          s,
          "corp",
          "continue_run",
          (a) => a.payload?.targetCardId === raptor,
        ),
      );
      const strengthBefore = getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === raptor,
      )!.strength!;
      s = response(s, "accept");
      expect(
        getPlayerView(s, "runner").own.rig!.find(
          (c) => c.instanceId === raptor,
        )!.strength,
      ).toBe(strengthBefore - 1);
      s = apply(s, offer(s, "runner", "jack_out"));
      s = apply(
        s,
        offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
      );
      s = passed(s);
      expect(
        getLegalActions(s, "corp").map((a) => a.payload?.targetDefinitionId),
      ).toEqual([breakerId]);
      expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
      s = response(target(s), "pay");
      expect(s.cardInstances[raptor]!.counters?.[counterType]).toBe(1);
      assertReplay(before, s);
    });
    it("carries the next-action debt across a native turn boundary when the run used the last action", () => {
      let s = fixture([breakerId]).before;
      s.runner.clicks = 1;
      const before = structuredClone(s);
      s = target(passed(encounterIce(s, "rd", definitionId)));
      expect(s.runner.clicks).toBe(0);
      s = response(s, "forgo");
      expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
      s = apply(s, offer(s, "runner", "jack_out"));
      expect(s.runner.clicks).toBe(0);
      expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
      s = apply(s, offer(s, "runner", "end_turn"));
      s = apply(s, offer(s, "corp", "mandatory_draw"));
      s = toRunnerTurnFromCorpMain(s);
      expect(s.activeSide).toBe("runner");
      expect(s.timingPoint).toBe("runner_action.main");
      expect(s.runner.clicks).toBe(3);
      expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
      expect(s.runnerTurnFlags?.futureActionDebtSources).toBeUndefined();
      assertReplay(before, s);
    });
  },
);
