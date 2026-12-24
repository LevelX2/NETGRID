import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  restructuring,
  restructuringFixture,
} from "../../../../../tests/cards/fortress-restructuring/fixture";

it("pays exactly the operation, keeps existing outer order, and conceals the selected same-title copy", () => {
  const f = restructuringFixture({ credits: 4, restricted: true });
  const legal = getLegalActions(f.state, "corp");
  expect(
    legal
      .filter(
        (a) =>
          a.source === f.operation &&
          a.payload?.operationInnermostIcePrivateId === f.restrictedIce,
      )
      .map((a) => a.payload?.operationInnermostIceServerId),
  ).toEqual(["hq", "rd"]);
  const choices = legal.filter(
    (a) =>
      a.source === f.operation &&
      a.payload?.operationInnermostIceServerId === f.server,
  );
  expect(choices.map((a) => a.payload?.operationInnermostIcePrivateId)).toEqual(
    [f.one, f.two],
  );
  const picked = choices[1]!;
  expect(picked.costs).toEqual([{ clicks: 1, credits: 4 }]);
  expect(picked.visibility).toBe("private_to_actor");
  const offers = buildMatchPlayerOffer(getPlayerView(f.state, "corp"));
  const offer =
    offers.legalActions[
      legal.findIndex((a) => a.actionId === picked.actionId)
    ]!;
  const command = {
    matchId: f.state.matchId,
    side: "corp" as const,
    actionId: offer.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "fortress-innermost",
  };
  const b = bindMatchActionOffer(f.state, command);
  if (!("action" in b)) throw Error(b.errorCode);
  const r = applyAction(f.state, b.action);
  if (!r.ok) throw Error(r.error.message);
  expect(r.state.corp.credits).toBe(0);
  expect(r.state.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(r.state.corp.servers.find((s) => s.id === f.server)!.ice).toEqual([
    f.two,
    ...f.existing,
  ]);
  expect(r.state.corp.hq).toContain(f.one);
  expect(r.state.corp.hq).not.toContain(f.two);
  expect(r.state.cardInstances[f.two]).toMatchObject({
    rezzed: false,
    faceup: false,
  });
  for (const side of ["corp", "runner"] as const) {
    const p = getPlayerView(r.state, side).publicEvents.at(-1)!.publicPayload;
    expect(p).toMatchObject({
      sourceDefinitionId: restructuring,
      operationInnermostIceServerId: f.server,
      operationInnermostIceInstallCostPaid: 0,
      operationInnermostIcePosition: 1,
    });
    expect(JSON.stringify(p)).not.toContain("operationInnermostIcePrivate");
    expect(JSON.stringify(p)).not.toContain("fortress-target-second");
  }
  const hidden = getPlayerView(r.state, "runner").servers.find((s) => s.id === f.server)!.ice[0]!;
  const own = getPlayerView(r.state, "corp").servers.find((s) => s.id === f.server)!.ice[0]!;
  expect(own.instanceId).toBe(f.two);
  expect(own.definitionId).toBe(r.state.cardInstances[f.two]!.definitionId);
  expect(hidden.known).toBe(false);
  expect(hidden.definitionId).toBeUndefined();
  expect(applyAction(r.state, b.action).ok).toBe(false);
  expect(
    replayEvents(f.state, r.state.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(r.state));
});
it("offers no operation with insufficient credits or no legal ICE, and ordinary installation still costs normally", () => {
  const cheap = restructuringFixture({ credits: 3 });
  expect(
    getLegalActions(cheap.state, "corp").some(
      (a) => a.source === cheap.operation,
    ),
  ).toBe(false);
  const f = restructuringFixture();
  const vanilla = getLegalActions(f.state, "corp").find(
    (a) =>
      a.source === f.one &&
      a.type === "install_card" &&
      a.payload?.serverId === f.server,
  )!;
  expect(vanilla.costs[0]?.credits).toBe(f.existing.length);
  const near = structuredClone(f.state);
  near.corp.hq = near.corp.hq.filter((id) => id === f.operation);
  expect(
    getLegalActions(near, "corp").some((a) => a.source === f.operation),
  ).toBe(false);
});
