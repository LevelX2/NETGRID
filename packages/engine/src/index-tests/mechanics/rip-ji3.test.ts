import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { publicInstallationOf } from "../../game/state/public-installation";
import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { ji3, ji3Fixture } from "../../../../../tests/cards/ji3/fixture";

it("admits only HQ and R&D, with zero rez cost and the ordinary install route", () => {
  const { state, source } = ji3Fixture({ inHq: true, credits: 0 });
  const targets = getLegalActions(state, "corp").filter(
    (a) => a.type === "install_card" && a.source === source,
  );
  expect(targets.map((a) => a.payload?.serverId).sort()).toEqual(["hq", "rd"]);
  for (const server of ["hq", "rd"] as const) {
    const installed = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === server,
    );
    const rezzed = apply(
      installed,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    expect(rezzed.cardInstances[source]?.rezzed).toBe(true);
    expect(rezzed.corp.servers.find((s) => s.id === server)?.root).toContain(source);
    expect(installed.corp.clicks).toBe(state.corp.clicks - 1);
    expect(rezzed.corp.clicks).toBe(installed.corp.clicks);
    expect(rezzed.corp.credits).toBe(0);
  }
});

it("charges three credits and removes one chosen public marker without touching another location or same-title copy", () => {
  const { state, source, first, second } = ji3Fixture();
  const offer = buildMatchPlayerOffer(getPlayerView(state, "corp"));
  const actions = offer.legalActions.filter(
    (a) => a.source === source && a.payload?.singleVirusCounterTargetScope,
  );
  expect(actions).toHaveLength(5);
  expect(getPlayerView(state, "runner").legalActions).toHaveLength(0);
  const firstRef = publicInstallationOf(state, first);
  const secondRef = publicInstallationOf(state, second);
  expect(firstRef).not.toBe(first);
  expect(secondRef).not.toBe(second);
  expect(firstRef).not.toBe(secondRef);
  expect(actions.some((a) => a.payload?.singleVirusCounterTargetCardId === secondRef)).toBe(true);
  const target = actions.find(
    (a) => a.payload?.singleVirusCounterTargetCardId === firstRef,
  )!;
  expect(target.costs).toEqual([{ credits: 3 }]);
  const bound = bindMatchActionOffer(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: target.actionId,
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "ji3-numbered-copy",
  });
  if (!("action" in bound)) throw Error(bound.errorCode);
  const used = applyAction(state, bound.action);
  if (!used.ok) throw Error(used.error.message);
  expect(used.state.corp.credits).toBe(0);
  expect(cardCounterAmount(used.state, first, "virus")).toBe(1);
  expect(cardCounterAmount(used.state, second, "virus")).toBe(1);
  expect(cardCounterAmount(used.state, second, "rip")).toBe(1);
  expect(used.state.purgeableRunnerVirusCounters).toEqual(
    state.purgeableRunnerVirusCounters,
  );
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(used.state, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      sourceDefinitionId: ji3,
      singleVirusCounterCreditsPaid: 3,
      counterMutations: [
        expect.objectContaining({
          operation: "remove",
          before: 2,
          amount: 1,
          after: 1,
        }),
      ],
    });
    expect(JSON.stringify(event.publicPayload)).not.toContain(
      "singleVirusCounterTargetKey",
    );
  }
  const drift = structuredClone(state);
  setCardCounterForTest(drift, first, "virus", 0);
  expect(applyAction(drift, bound.action).ok).toBe(false);
  expect(drift.corp.credits).toBe(3);
  const alternative = apply(
    state,
    "corp",
    (a) =>
      a.source === source &&
      a.payload?.singleVirusCounterTargetServerId === "archives",
  );
  expect(
    alternative.purgeableRunnerVirusCounters?.servers?.archives
      ?.socket_archives,
  ).toBeUndefined();
  expect(cardCounterAmount(alternative, first, "virus")).toBe(2);
  for (const after of [used.state, alternative])
    expect(
      replayEvents(state, after.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
});

it.each([{ credits: 2 }, { counters: false }, { rezzed: false }])(
  "makes no ineffective or unfunded removal offer (%j)",
  (options) => {
    const { state } = ji3Fixture(options);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.payload?.singleVirusCounterTargetKey,
      ),
    ).toBe(false);
  },
);
