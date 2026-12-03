import type { GameState, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyPublicInstallContext } from "./public-install-context";

const result = {
  archivesRootInstalled: true,
  sourceDefinitionId: 646,
  targetCardDefinitionId: 28,
  targetCardInstanceId: "restored-upgrade",
  serverId: "r3",
  serverLabel: "Remote 3",
  installCreditsPaid: 0,
};

function project(payload: NonNullable<LegalAction["payload"]>) {
  const action: LegalAction = {
    actionId: "restore",
    side: "corp",
    type: "activated_card_ability",
    label: "internal label",
    source: "agenda",
    timingPoint: "corp_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    expiresAtStateVersion: 1,
    visibility: "private_to_actor",
    payload,
  };
  const context: Record<string, unknown> = {};
  applyPublicInstallContext({} as GameState, action, context, undefined, {
    definitionFor: () => {
      throw new Error("must not reconstruct historical result");
    },
  });
  return context;
}

describe("public Archives root installation result", () => {
  it("publishes the known Archives target and actual installation result without a state lookup", () => {
    expect(project(result)).toEqual(result);
  });

  it.each([
    { sourceDefinitionId: undefined },
    { targetCardDefinitionId: undefined },
    { targetCardInstanceId: undefined },
    { serverId: undefined },
    { serverId: "new_remote" },
    { serverLabel: undefined },
    { installCreditsPaid: undefined },
    { installCreditsPaid: -1 },
  ])("rejects an incomplete or unresolved result: %j", (change) => {
    const payload: Record<string, string | number | boolean> = { ...result };
    for (const [key, value] of Object.entries(change)) {
      if (value === undefined) delete payload[key];
      else payload[key] = value;
    }
    expect(() => project(payload)).toThrow(
      "public_archives_root_install_result_binding_missing",
    );
  });
});
