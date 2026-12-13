import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { prefix14 } from "./panzer-14.test-support";
import { prefix23 } from "./panzer-23.test-support";
import { panzerPosition, panzerDecision } from "./panzer-position.test-support";
import { termBudget } from "../corp-deck-playbook";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [150, "e44f053d", 4],
  [207, "8a8ffef9", 6],
] as const)(
  "revalidates the R&D contract before spending the remaining clicks at version %i",
  (version, hash, due) => {
    const state = panzerPosition(prefix14, version, hash);
    const install = panzerDecision(state);
    const allocation = allocateCorpCentralDefenseFromAiFacts({
      input: install.input,
    });
    expect(allocation).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      evidence: {
        hq: { expectedAgendaLoss: { numerator: 0 } },
        rd: { threat: version === 150 ? "acute" : "terminal" },
      },
    });
    const hq = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    if (version === 150)
      expect(
        install.input.legalActions.some(
          (a) => a.type === "play_operation" && a.payload?.targetCardId === hq,
        ),
      ).toBe(true);
    expect(install.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(install.action).toMatchObject({
      type: "install_card",
      payload: { serverId: "rd" },
    });
    const ice = install.action.source!;
    expect(install.after.cardInstances[ice]!.rezzed).toBe(false);
    const contract = panzerDecision(install.after);
    expect(contract.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(contract.action).toMatchObject({
      type: "play_operation",
      payload: { targetCardId: ice },
    });
    expect(contract.after.cardInstances[ice]).toMatchObject({
      rezzed: true,
      counters: { term: 17 },
    });
    expect(contract.after.cardInstances[hq]?.rezzed).toBe(
      state.cardInstances[hq]?.rezzed,
    );
    const last = panzerDecision(contract.after);
    expect(
      termBudget(last.input, last.input.playerView.own.credits),
    ).toMatchObject({ covered: true, due });
    expect(last.after.corp.clicks).toBe(0);
  },
);

it("does not stage the same unaffordable second layer behind a demonstrated stop", () => {
  const state = panzerPosition(prefix23, 151, "98ab585e");
  const { input, after } = panzerDecision(state);
  expect(
    input.legalActions.some(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "rd" &&
        state.cardInstances[a.source!]!.definitionId === 73,
    ),
  ).toBe(true);
  expect(after.corp.servers.find((s) => s.id === "rd")!.ice).toEqual(
    state.corp.servers.find((s) => s.id === "rd")!.ice,
  );
});
