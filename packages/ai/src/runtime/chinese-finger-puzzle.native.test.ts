import { afterEach, describe, expect, it } from "vitest";
import {
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { applyAction } from "../../../engine/src/index";
import { readPostInstallSourceRezBranches } from "../corp/defense/post-install-source-rez-branches";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  fixture as sourceFixture,
  passed as passSource,
  strengthCounterCards,
  assertReplay,
  apply,
  offer,
} from "../../../../tests/chrysalid-matrix/chinese-finger-puzzle/fixture";
afterEach(resetResidentPlanPortfolioMemory);
describe.each(strengthCounterCards)(
  "$title",
  ({ definitionId, counterType, breakerId, pumpBreakerId, rezCost }) => {
    const fixture = (programs: number[] = [breakerId, pumpBreakerId]) =>
      sourceFixture(programs, definitionId);
    const passed = (state: Parameters<typeof passSource>[0]) =>
      passSource(state, breakerId);
    it("materializes an actual Defense preparation head before installation and its native rez", () => {
      const f = fixture([]);
      const { corpDeck } = f;
      let s = f.preparation;
      for (const id of s.corp.hq.filter((id) => id !== f.ice)) {
        s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
        s.corp.rd.push(id);
      }
      s.corp.hq = [f.ice];
      addCorpCardToHqForTest(s, 599, "exposed-agenda");
      scoreRunnerAgendaForTest(s, 599);
      addCorpCardToHqForTest(s, 617, "prior-agenda");
      scoreRunnerAgendaForTest(s, 617);
      addCorpCardToHqForTest(s, 599, "agenda-to-protect");
      s.corp.credits = rezCost;
      s.corp.clicks = 2;
      const before = structuredClone(s);
      const decide = (state: typeof s) => {
        const input = buildAiDecisionInput(state, "corp", {
          difficulty: "hard",
          decisionId: "puzzle-preparation",
          ownDeckSnapshot: {
            deckSnapshotId: corpDeck.id,
            side: "corp",
            cards: [
              ...corpDeck.cards.map((c) => ({
                cardId: c.id,
                quantity: c.quantity,
              })),
              { cardId: 599, quantity: 2 },
              { cardId: 617, quantity: 1 },
            ],
          },
        });
        const installOffer = input.legalActions.find(
          (a) => a.source === f.ice && a.payload?.serverId === "hq",
        );
        if (installOffer) {
          const read = readPostInstallSourceRezBranches({
            action: installOffer,
            source: input.playerView.own.gripOrHq.find(
              (c) => c.instanceId === f.ice,
            )!,
            currentIce: [],
            targetServerId: "hq",
            stateVersion: s.stateVersion,
            availableCreditsAfterInstall: s.corp.credits,
          });
          expect(
            read.status,
            JSON.stringify(
              read.status === "unknown" ? read : { status: read.status },
            ),
          ).toBe("known");
        }
        const d = chooseAiAction(input);
        const a = input.legalActions.find((a) => a.actionId === d.actionId)!;
        const debug = d.decisionDebug!.planFirstDecision!;
        expect(d.fallbackUsed).toBe(false);
        expect(
          debug.selectedPlan?.moduleId,
          JSON.stringify(debug.selectedPlan),
        ).toBe("corp.defend_servers");
        expect(debug.route).toMatchObject({
          actionId: a.actionId,
          stateVersion: state.stateVersion,
          stepId: debug.selectedStep!.stepId,
        });
        return a;
      };
      const install = decide(s);
      expect(install).toMatchObject({ type: "install_card", source: f.ice });
      s = apply(s, install);
      s = toRunnerTurnFromCorpMain(s);
      const server = install.payload!.serverId;
      s = apply(
        s,
        offer(s, "runner", "start_run", (a) => a.payload?.serverId === server),
      );
      const rez = decide(s);
      expect(rez).toMatchObject({ type: "rez_ice", source: f.ice });
      s = apply(s, rez);
      expect(s.cardInstances[f.ice]!.counters?.[counterType]).toBe(2);
      assertReplay(before, s);
    });
    it.each([false, true])(
      "native Defense target and Runner resource tradeoff with expiring payment %s",
      (expiring) => {
        const f = fixture();
        const { corpDeck, runnerDeck } = f;
        const raptor = f.state.runner.rig.programs.find(
          (id) => f.state.cardInstances[id]!.definitionId === pumpBreakerId,
        )!;
        let s = apply(
          f.state,
          offer(
            f.state,
            "runner",
            "pump_breaker",
            (a) => a.source === raptor || a.payload?.breakerId === raptor,
          ),
        );
        s = passed(s);
        if (expiring) s.run!.badPublicityCredits = 3;
        const before = structuredClone(s);
        for (const side of ["corp", "runner"] as const) {
          const deck = side === "corp" ? corpDeck : runnerDeck;
          const input = buildAiDecisionInput(s, side, {
            difficulty: "hard",
            decisionId: `puzzle-${side}`,
            ownDeckSnapshot: {
              deckSnapshotId: deck.id,
              side,
              cards: deck.cards.map((c) => ({
                cardId: c.id,
                quantity: c.quantity,
              })),
            },
          });
          expect(
            input.legalActions.every(
              (a) => a.payload?.strengthCounterTransfer === true,
            ),
            JSON.stringify(input.legalActions),
          ).toBe(true);
          if (side === "runner") {
            expect(
              input.legalActions.some((a) => a.payload?.decision === "pay"),
            ).toBe(true);
            expect(s.runner.credits).toBeGreaterThanOrEqual(3);
          }
          const original = structuredClone(input),
            d = chooseAiAction(input);
          expect(input).toEqual(original);
          expect(d.fallbackUsed).toBe(false);
          expect(d.timeoutUsed).toBe(false);
          const a = input.legalActions.find((a) => a.actionId === d.actionId)!;
          expect(a.payload?.decision).toBe(
            side === "corp" ? "target" : expiring ? "pay" : "accept",
          );
          const debug = d.decisionDebug!.planFirstDecision!;
          expect(debug.selectedPlan?.moduleId).toBe(
            side === "corp"
              ? "corp.defend_servers"
              : "runner.convert_run_window",
          );
          expect(debug.route?.actionId).toBe(d.actionId);
          const creditsBefore = s.runner.credits;
          const targetId = a.payload?.targetCardId as string;
          const countersBefore =
            s.cardInstances[targetId]!.counters?.[counterType] ?? 0;
          const r = applyAction(s, {
            matchId: s.matchId,
            side,
            actionId: d.actionId!,
            clientKnownStateVersion: s.stateVersion,
            ...(d.selectedChoices
              ? { selectedChoices: d.selectedChoices }
              : {}),
          });
          if (!r.ok) throw Error(JSON.stringify(r.error));
          s = r.state;
          if (side === "runner") {
            expect(s.runner.credits).toBe(creditsBefore);
            expect(s.run!.badPublicityCredits).toBe(0);
            expect(
              s.cardInstances[targetId]!.counters?.[counterType] ?? 0,
            ).toBe(countersBefore + (expiring ? 0 : 1));
          }
        }
        expect(s.strengthCounterTransfer).toBeUndefined();
        assertReplay(before, s);
      },
    );
  },
);
