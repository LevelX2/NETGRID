import { afterEach, describe, expect, it } from "vitest";
import securityPurgeJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-177-security-purge-install-targets-d48.json";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import type { DefenseState } from "../../plans/corp-core-plan-contracts";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeCheckpointPosition,
  currentNativeDecision,
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function allocate(bare?: "hq" | "rd") {
  const p = nativeCheckpointPosition(securityPurgeJson, (state) => {
    if (!bare) return;
    for (const id of [...state.corp.servers.find((s) => s.id === bare)!.ice]) {
      removeFromAllZones(state, id);
      state.corp.archives.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      });
    }
  });
  const result = currentNativeDecision(p.input);
  expect(result.action.type).toBe("resolve_choice");
  expect(result.root?.moduleId).toBe("corp.defend_servers");
  expect(result.executor?.moduleId).toBe("corp.defend_servers");
  const choice = p.input.playerView.pendingChoice!;
  expect(result.decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  const selectedIds = result.decision.selectedChoices!
    .selectedOptionIds as string[];
  expect(selectedIds).toHaveLength(choice.minSelections);
  const allocation = (result.root!.moduleState as DefenseState)
    .centralAllocation;
  expect(allocation?.status).toBe("known");
  if (allocation?.status !== "known")
    throw Error("Missing native central-defense allocation");
  const placements = selectedIds.map((selectedId) => {
    const option = choice.options.find((o) => o.id === selectedId)!;
    expect(option.selectable).not.toBe(false);
    const [iceId, serverId] = String(option.value).split("|");
    if (!bare) expect(serverId).toBe(allocation.selectedServerId);
    if (bare) expect(serverId).toBe(bare);
    expect(
      p.state.corp.servers.find((s) => s.id === serverId)!.ice,
    ).not.toContain(iceId);
    expect(option.metadata?.creditCost).toBeGreaterThanOrEqual(0);
    return {
      iceId: iceId!,
      serverId: serverId!,
      credits: option.metadata!.creditCost!,
    };
  });
  const after = applyNativeDecision(p.state, "corp", result.decision);
  for (const placement of placements)
    expect(
      after.corp.servers.find((s) => s.id === placement.serverId)!.ice,
    ).toContain(placement.iceId);
  expect(after.corp.credits).toBe(
    p.state.corp.credits - placements.reduce((sum, p) => sum + p.credits, 0),
  );
  for (const server of p.state.corp.servers)
    for (const oldIce of server.ice)
      expect(after.corp.servers.find((s) => s.id === server.id)!.ice).toContain(
        oldIce,
      );
  expectNativeReplay(p.state, after);
}
describe("selfplay 177 Security Purge install targets decision checkpoint", () => {
  it("binds the choice to the current central-defense allocation", () =>
    allocate());
  it.each(["hq", "rd"] as const)(
    "allocates the revealed ICE to the currently bare %s central",
    (bare) => allocate(bare),
  );
});
