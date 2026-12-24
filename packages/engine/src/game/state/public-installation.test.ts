import { publicInstallationRef, type GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup } from "../../index";
import {
  concealInstallationOrder,
  publicInstallationOf,
  settlePublicInstallations,
  withPublicInstallations,
} from "./public-installation";

function withIce(count: number): { state: GameState; ids: string[] } {
  const state = createGameAfterSetup({ seed: "public-installation" });
  const ids = state.corp.rd.splice(0, count);
  state.corp.servers.find(({ id }) => id === "rd")!.ice.push(...ids);
  for (const id of ids)
    state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
  return { state, ids };
}

const refs = (state: GameState, ids: string[]) =>
  ids.map((id) => state.cardInstances[id]!.publicInstallation);

describe("public installation references", () => {
  it("numbers installations by board order and keeps them", () => {
    const { state, ids } = withIce(2);
    settlePublicInstallations(state);
    expect(refs(state, ids)).toEqual([
      publicInstallationRef(1),
      publicInstallationRef(2),
    ]);
    state.cardInstances[ids[0]!]!.rezzed = true;
    settlePublicInstallations(state);
    state.cardInstances[ids[0]!]!.rezzed = false;
    settlePublicInstallations(state);
    expect(refs(state, ids)).toEqual([
      publicInstallationRef(1),
      publicInstallationRef(2),
    ]);
  });

  it("never reuses the number of a card that left its installation", () => {
    const { state, ids } = withIce(1);
    settlePublicInstallations(state);
    const { ice } = state.corp.servers.find(({ id }) => id === "rd")!;
    ice.pop();
    settlePublicInstallations(state);
    expect(refs(state, ids)).toEqual([undefined]);
    ice.push(ids[0]!);
    settlePublicInstallations(state);
    expect(refs(state, ids)).toEqual([publicInstallationRef(2)]);
  });

  it("ends references of a secret rearrangement unless the card stays certain", () => {
    const { state, ids } = withIce(3);
    settlePublicInstallations(state);
    state.cardInstances[ids[0]!]!.rezzed = true;
    concealInstallationOrder(state, ids.slice(0, 2));
    expect(refs(state, ids)).not.toContain(undefined);
    concealInstallationOrder(state, ids);
    expect(refs(state, ids)).toEqual([
      publicInstallationRef(1),
      undefined,
      undefined,
    ]);
  });

  it("names a prepared position without changing it", () => {
    const { state, ids } = withIce(2);
    const before = structuredClone(state);
    const named = withPublicInstallations(state);
    expect(state).toEqual(before);
    expect(refs(named, ids)).toEqual(
      ids.map((id) => publicInstallationOf(state, id)),
    );
    expect(withPublicInstallations(named)).toBe(named);
  });
});
