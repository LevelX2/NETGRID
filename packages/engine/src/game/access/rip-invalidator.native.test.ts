import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../state/zone-mutation";
import { brazen } from "../../../../../tests/cards/brazen-ai/fixture";
import {
  invalidator,
  invalidatorFixture,
  openInvalidatorAccess,
} from "../../../../../tests/cards/invalidator/fixture";

type State = ReturnType<typeof invalidatorFixture>["state"];
const offers = (s: State) =>
  getLegalActions(s, "runner").filter(
    (a) =>
      a.type === "trash_accessed_card" &&
      a.payload?.agendaTrashProgramDefinitionId === invalidator,
  );
function replay(initial: State, state: State) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

it.each([7, 8])(
  "offers trash only when the actual five-credit steal is unaffordable; starting with %i",
  (credits) => {
    const f = invalidatorFixture({ credits });
    const at = openInvalidatorAccess(f);
    expect(at.runner.credits).toBe(credits - 3);
    expect(at.run?.accessedCardId).toBe(f.agenda);
    expect(at.run?.attackedServerId).toBe(f.serverId);
    expect(at.runner.rig.programs).toContain(f.programs[0]);
    expect(at.cardInstances[f.agenda]!.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: f.serverId });
    const steal = getLegalActions(at, "runner").find(
      (a) => a.type === "steal_agenda",
    );
    expect(offers(at)).toHaveLength(credits === 7 ? 1 : 0);
    if (credits === 8) {
      expect(steal?.costs).toEqual([{ credits: 5 }]);
      const stolen = apply(at, "runner", (a) => a.actionId === steal?.actionId);
      expect(stolen.runner.scoreArea).toContain(f.agenda);
      expect(stolen.cardInstances[f.agenda]!.zone).toEqual({ side: "runner", zone: "scoreArea" });
      expect(stolen.corp.servers.find(({ id }) => id === f.serverId)?.root ?? []).not.toContain(f.agenda);
      expect(stolen.runner.credits).toBe(0);
      replay(f.state, stolen);
      return;
    }
    expect(steal).toBeUndefined();
    const trash = offers(at)[0]!;
    expect(trash).toMatchObject({
      source: f.agenda,
      costs: [],
      payload: {
        agendaTrashProgramId: f.programs[0],
        agendaTrashProgramReason: "steal_cost_unaffordable",
        accessTrashCostOverride: 0,
      },
    });
    const decline = apply(at, "runner", (a) => a.type === "decline_trash");
    expect(
      decline.corp.servers.find((s) => s.id === f.serverId)?.root,
    ).toContain(f.agenda);
    expect(decline.runner.credits).toBe(9);
    const trashed = apply(at, "runner", (a) => a.actionId === trash.actionId);
    expect(trashed.corp.archives).toContain(f.agenda);
    expect(trashed.cardInstances[f.agenda]!.zone).toEqual({ side: "corp", zone: "archives" });
    expect(trashed.corp.servers.find(({ id }) => id === f.serverId)?.root ?? []).not.toContain(f.agenda);
    expect(trashed.runner.scoreArea).not.toContain(f.agenda);
    expect(trashed.runner.credits).toBe(9); // Brazen AI's printed non-steal reward survives the real trash.
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(trashed, side)
        .publicEvents.slice()
        .reverse()
        .find(
          (e) => e.publicPayload.agendaTrashProgramDefinitionId === invalidator,
        );
      expect(event?.publicPayload).toMatchObject({
        agendaTrashProgramReason: "steal_cost_unaffordable",
      });
      expect(JSON.stringify(event?.publicPayload)).not.toContain(f.programs[0]);
    }
    const beforeStale = hashState(trashed);
    const stale = applyAction(trashed, {
      matchId: trashed.matchId,
      side: "runner",
      actionId: trash.actionId,
      clientKnownStateVersion: at.stateVersion,
      idempotencyKey: "invalidator-stale",
    });
    expect(stale.ok).toBe(false);
    expect(hashState(trashed)).toBe(beforeStale);
    replay(f.state, decline);
    replay(f.state, trashed);
  },
);

it("handles two Net Matrix run-start payments before evaluating Brazen AI's blocked steal and free trash", () => {
  const f = invalidatorFixture({ credits: 11, tollCopies: 2 });
  const state = openInvalidatorAccess(f);
  expect(state.runner.credits).toBe(4);
  expect(state.run?.accessedCardId).toBe(f.agenda);
  expect(state.cardInstances[f.agenda]?.definitionId).toBe(brazen);
  const paid = state.eventLog.filter(
    (e) => e.publicPayload.scoredRunStartTollStatus === "paid",
  );
  expect(paid).toHaveLength(2);
  expect(
    paid.map((e) => e.publicPayload.scoredRunStartTollCreditsPaid),
  ).toEqual([2, 2]);
  expect(offers(state)).toHaveLength(1);
  const trashed = apply(
    state,
    "runner",
    (a) => a.actionId === offers(state)[0]!.actionId,
  );
  expect(trashed.runner.credits).toBe(9);
  expect(trashed.corp.archives).toContain(f.agenda);
  replay(f.state, trashed);
});

it("does not turn a voluntary refusal or an uninstalled source into a trash permission", () => {
  const f = invalidatorFixture({ tax: false, target: "rd", credits: 3 });
  const access = openInvalidatorAccess(f);
  expect(offers(access)).toHaveLength(0);
  expect(
    getLegalActions(access, "runner").some((a) => a.type === "steal_agenda"),
  ).toBe(true);

  const blocked = invalidatorFixture({ credits: 4 });
  const noSource = openInvalidatorAccess(blocked, 0);
  expect(noSource.runner.grip).toContain(blocked.programs[0]);
  expect(noSource.runner.rig.programs).not.toContain(blocked.programs[0]);
  expect(offers(noSource)).toHaveLength(0);
  expect(
    getLegalActions(noSource, "runner").some((a) => a.type === "steal_agenda"),
  ).toBe(false);
});

it("allows trash of a printed no-score agenda without taking away the alternative installation", () => {
  const f = invalidatorFixture({
    credits: 6,
    tax: false,
    target: "theorem",
    copies: 2,
  });
  const at = openInvalidatorAccess(f);
  const trash = offers(at);
  expect(trash).toHaveLength(1);
  expect(trash[0]?.payload?.agendaTrashProgramReason).toBe(
    "printed_access_forbids_scoring",
  );
  const installed = apply(at, "runner", (a) => a.type === "steal_agenda");
  expect(installed.runner.rig.programs).toContain(f.agenda);
  const trashed = apply(at, "runner", (a) => a.actionId === trash[0]!.actionId);
  expect(trashed.corp.archives).toContain(f.agenda);
  expect(trashed.runner.rig.programs).not.toContain(f.agenda);
  replay(f.state, installed);
  replay(f.state, trashed);
});

it("counts a currently available payment-support resource but not its tapped copy", () => {
  const f = invalidatorFixture({ credits: 7 });
  const ready = openInvalidatorAccess(f);
  const support = "runner-invalidator-swiss";
  ready.runner.rig.resources.push(support);
  ready.cardInstances[support] = {
    ...ready.cardInstances[f.programs[0]!]!,
    instanceId: support,
    definitionId: 210,
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "rig" },
  };
  expect(ready.runner.credits).toBe(4);
  expect(offers(ready)).toHaveLength(0);
  const paying = apply(ready, "runner", (a) => a.type === "steal_agenda");
  expect(paying.runnerCostPenaltySupportWindow).toMatchObject({
    amountDue: 5,
    paymentContext: "runner_steal_agenda",
  });
  expect(
    getLegalActions(paying, "runner").some((a) => a.source === support),
  ).toBe(true);

  const blocked = structuredClone(ready);
  blocked.cardInstances[support]!.tapped = true;
  expect(offers(blocked)).toHaveLength(1);
  expect(
    getLegalActions(blocked, "runner").some((a) => a.type === "steal_agenda"),
  ).toBe(false);
});

it("does not offer to trash an agenda that is already in Archives", () => {
  const f = invalidatorFixture({ credits: 3, tax: false, target: "theorem" });
  removeFromAllZones(f.state, f.agenda);
  f.state.corp.archives.unshift(f.agenda);
  f.state.cardInstances[f.agenda]!.zone = { side: "corp", zone: "archives" };
  f.state.cardInstances[f.agenda]!.faceup = true;
  const at = openInvalidatorAccess({ ...f, serverId: "archives" });
  expect(offers(at)).toHaveLength(0);
});
