import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessCorpAgendaInstallProtection } from "../defense/agenda-install-risk-projection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { compareCorpAgendaInstallWindow } from "./score-agenda-window-comparison";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "uses native public Heap recovery availability=%s in the next Runner scoring-window assessment",
  (recoveryInstalled) => {
    const game = agendaRiskFixture({
      name: `risk-native-public-heap-${recoveryInstalled}`,
      credits: 20,
      handIceCount: 0,
      iceDefinitionId: 491,
      runnerDeckCards: [
        { id: 233, quantity: 10 },
        { id: 377, quantity: 10 },
      ],
      initializeRunner(state) {
        // Declared initial public inventory, before the first native action.
        // Subsequent recovery and installation use the actual offered actions.
        const inventory = [...state.runner.grip, ...state.runner.stack];
        const breaker = inventory.find(
          (id) => state.cardInstances[id]!.definitionId === 233,
        )!;
        const recovery = inventory.find(
          (id) => state.cardInstances[id]!.definitionId === 377,
        )!;
        const removed = new Set([
          breaker,
          ...(recoveryInstalled ? [recovery] : []),
        ]);
        state.runner.grip = state.runner.grip.filter((id) => !removed.has(id));
        state.runner.stack = state.runner.stack.filter(
          (id) => !removed.has(id),
        );
        state.runner.heap.push(breaker);
        Object.assign(state.cardInstances[breaker]!, {
          zone: { side: "runner", zone: "heap" },
          faceup: true,
        });
        if (recoveryInstalled) {
          state.runner.rig.resources.push(recovery);
          Object.assign(state.cardInstances[recovery]!, {
            zone: { side: "runner", zone: "rig" },
            faceup: true,
            rezzed: true,
          });
        }
        state.runner.credits = 10;
      },
    });
    game.installIce();
    const input = game.input();
    const prepared = visibleRunnerHeapBreakerPreparations(input);
    const heapBreakerId = game.state.runner.heap.at(-1)!;
    expect(prepared.length > 0).toBe(recoveryInstalled);
    if (recoveryInstalled) {
      const heapRef = `heap-${game.state.runner.heap.indexOf(heapBreakerId) + 1}`;
      expect(heapRef).not.toBe(heapBreakerId);
      expect(input.playerView.opponent.discardCards?.find((card) => card.instanceId === heapRef))
        .toMatchObject({ definitionId: 233, known: true });
      expect(prepared.find((candidate) => candidate.card.instanceId === heapRef)).toMatchObject({
        card: { instanceId: heapRef, definitionId: 233 },
        preparationClicks: 2,
        preparationCreditCost: 7,
        recoveryCount: 1,
      });
    }
    const install = input.legalActions.find(
      (action) =>
        action.payload?.placement === "root" &&
        action.payload.serverId === "r1",
    )!;
    const assessment = assessCorpAgendaInstallProtection(
      input,
      install,
      {
        creditBreakdown: [
          { reserveId: `remaining_advancement:${install.source}`, credits: 3 },
        ],
        hardClickReserve: 0,
      },
      { numerator: 0, denominator: 1 },
    ).assessment;
    if (assessment.knowledge !== "known")
      throw new Error(assessment.unknownReason);
    expect(assessment.protection.runnerAccessSuccessProbability).toEqual({
      numerator: recoveryInstalled ? 1 : 0,
      denominator: 1,
    });
    if (!recoveryInstalled) return;
    game.perform("end_turn");
    const recoveredId = game.state.runner.heap.at(-1)!;
    game.perform(
      "activated_card_ability",
      (action) => game.state.cardInstances[action.source]?.definitionId === 377,
      "runner",
    );
    expect(game.state.runner.grip).toContain(recoveredId);
    game.perform(
      "install_card",
      (action) => action.source === recoveredId,
      "runner",
    );
    expect(game.state.runner.rig.programs).toContain(recoveredId);
    expect(game.state.runner.heap).not.toContain(recoveredId);
    expect(game.state.runner.credits).toBe(3);
    expect(game.state.runner.clicks).toBe(2);
  },
);

it("uses native HQ multiaccess and the agendas actually remaining after installation", () => {
  const game = agendaRiskFixture({
    name: "risk-native-hq-multiaccess",
    credits: 30,
    agendasInHq: 2,
    handIceCount: 2,
    runnerProgramId: 341,
  });
  game.installIce("rd");
  game.installIce();
  game.perform("end_turn");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  const input = game.input();
  expect(
    input.playerView.corpCentralAccessQuotes?.find(
      (quote) => quote.serverId === "hq",
    ),
  ).toMatchObject({
    complete: true,
    effectiveAccessCount: 2,
    isMultiaccess: true,
  });
  const install = input.legalActions.find(
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  )!;
  expect(compareCorpAgendaInstallWindow(input, install, 0)).toMatchObject({
    knowledge: "known",
    before: { maximumAccessiblePoints: 4 },
    after: { maximumAccessiblePoints: 2 },
    disposition: "improves_access_exposure",
  });
});
