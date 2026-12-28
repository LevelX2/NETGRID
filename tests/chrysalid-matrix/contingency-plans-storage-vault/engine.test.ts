import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { breaks } from "../selective-power-spike/fixture";
import { enter } from "../ai-template/fixture";
import { expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  hostOperations,
  offer,
  playOffers,
  score,
  vaultPosition,
} from "./fixture";

it("scores four plus two, reveals exactly one selected HQ and Archives Operation, and plays them normally without polluting HQ", () => {
  const f = vaultPosition();
  const started = score(f.state, f.vault);
  expect(started.corp.scoreArea).toContain(f.vault);
  expect(started.pendingChoice?.maxSelections).toBe(2);
  expect(
    started.pendingChoice?.options.some((o) => o.value === f.nonOperation),
  ).toBe(false);
  expect(getPlayerView(started, "runner").pendingChoice).toBeUndefined();
  const sealed = hostOperations(started, [f.hq, f.archives]);
  expect(sealed.corp.hq).not.toContain(f.hq);
  expect(sealed.corp.archives).not.toContain(f.archives);
  expect(sealed.corp.archives).toContain(f.nonOperation);
  for (const id of [f.hq, f.archives]) {
    expect(sealed.cardInstances[id]).toMatchObject({
      faceup: false,
      rezzed: false,
      hostedOn: f.vault,
      zone: { side: "special", zone: "set_aside" },
    });
    const runner = getPlayerView(sealed, "runner");
    expect(runner.specialZones?.setAside.every((c) => !c.known)).toBe(true);
    expect(JSON.stringify(runner)).not.toContain(id);
  }
  const revealed =
    sealed.eventLog.at(-1)?.publicPayload
      .scoredAgendaHostedOperationDefinitionIds;
  expect(
    typeof revealed === "string" ? revealed.split(",").sort() : revealed,
  ).toEqual(["500", "507"]);
  expect(
    getPlayerView(sealed, "corp").specialZones?.setAside.find(
      (c) => c.instanceId === f.hq,
    ),
  ).toMatchObject({ known: true, hostedOn: f.vault });
  const day = playOffers(sealed, f.hq)[0]!;
  const night = playOffers(sealed, f.archives)[0]!;
  expect(day.payload?.corpOperationHostId).toBe(f.vault);
  expect(day.costs).toEqual([{ clicks: 1, credits: 0 }]);
  expect(night.costs).toEqual([{ clicks: 1, credits: 0 }]);
  const after = apply(sealed, day);
  expect(after.corp.clicks).toBe(sealed.corp.clicks - 1);
  expect(after.corp.credits).toBe(sealed.corp.credits + 1);
  expect(after.corp.hq.length).toBe(sealed.corp.hq.length + 2);
  expect(after.corp.archives).toContain(f.hq);
  expect(after.cardInstances[f.hq]!.hostedOn).toBeUndefined();
  expect(after.specialZones?.setAside).not.toContain(f.hq);
  expect(playOffers(after, f.hq)).toEqual([]);
  const afterBoth = apply(after, playOffers(after, f.archives)[0]!);
  expect(afterBoth.corp.archives).toContain(f.archives);
  assertReplay(f.state, afterBoth);
});

it("has no search at exact difficulty and allows neither multiple-for-one nor cards from a changed zone", () => {
  const exact = vaultPosition(4);
  expect(score(exact.state, exact.vault).pendingChoice).toBeUndefined();
  const f = vaultPosition(5);
  const started = score(f.state, f.vault);
  const choice = started.pendingChoice!;
  expect(choice.maxSelections).toBe(1);
  const action = offer(started, "corp", (a) => a.type === "resolve_choice");
  const make = (state: typeof started, ids: string[]) =>
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ids.map((id) => `host:${id}`),
      },
    });
  expect(make(started, [f.hq, f.archives]).ok).toBe(false);
  const changed = structuredClone(started);
  changed.corp.hq = changed.corp.hq.filter((id) => id !== f.hq);
  changed.corp.rd.push(f.hq);
  changed.cardInstances[f.hq]!.zone = { side: "corp", zone: "rd" };
  expect(make(changed, [f.hq]).ok).toBe(false);
  const declined = hostOperations(started, []);
  expect(declined.specialZones?.setAside).not.toContain(f.hq);
  expect(declined.corp.hq).toContain(f.hq);
  expect(declined.corp.archives).toContain(f.archives);
  assertReplay(f.state, declined);
});

it("releases remaining hosted Operations to Archives once when the scored host leaves", () => {
  const f = vaultPosition(6, "retire");
  f.state.specialZoneHarness = {
    actor: "corp",
    cardInstanceId: f.vault,
    removedFromGame: { visibility: "public" },
  };
  const sealed = hostOperations(score(f.state, f.vault), [f.hq, f.archives]);
  const moved = apply(
    sealed,
    offer(
      sealed,
      "corp",
      (a) =>
        a.type === "move_to_removed_from_game" && a.payload?.cardId === f.vault,
    ),
  );
  expect(moved.corp.scoreArea).not.toContain(f.vault);
  for (const id of [f.hq, f.archives]) {
    expect(moved.corp.archives.filter((x) => x === id)).toHaveLength(1);
    expect(moved.cardInstances[id]).toMatchObject({
      faceup: true,
      zone: { side: "corp", zone: "archives" },
    });
    expect(moved.cardInstances[id]?.hostedOn).toBeUndefined();
    expect(playOffers(moved, id)).toEqual([]);
  }
  assertReplay(f.state, moved);
});

it("plays a stored C037 in its real Runner-turn countertrace window and removes its host binding", () => {
  const f = vaultPosition(5, "C037");
  const spike = addCorpCardToHqForTest(f.state, 1037, "vault_spike");
  const ice = addRezzedCorpIceForTest(f.state, 449, "hq", "vault_spike_wall");
  const confirmed = hostOperations(score(f.state, f.vault), [spike]);
  let runner = apply(
    confirmed,
    offer(confirmed, "corp", (a) => a.type === "end_turn"),
  );
  const discard = runner.pendingChoice;
  if (discard?.source === "discard_phase") {
    runner = apply(
      runner,
      offer(runner, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: discard.choiceId,
        selectedOptionIds: discard.options
          .slice(0, discard.minSelections)
          .map((o) => String(o.id)),
      },
    );
  }
  const breaker = addInstalledRunnerProgramForTest(
    runner,
    1042,
    "vault_c037_breaker",
  );
  runner.traceRulesProfile = "modern_open";
  runner.runner.credits = 8;
  const starting = structuredClone(runner);
  runner = enter(runner, ice);
  const paid = apply(runner, breaks(runner, breaker)[0]!);
  const reaction = paid.pendingChoice!.options.find((o) => o.id === spike);
  expect(reaction?.paidBreakCountertraceQuote?.hostedAgenda).toEqual({
    cardId: f.vault,
    definitionId: 1003,
  });
  const hidden = getPlayerView(paid, "runner");
  expect(hidden.pendingChoice).toBeUndefined();
  expect(JSON.stringify(hidden)).not.toContain(spike);
  const traced = apply(
    paid,
    offer(paid, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: paid.pendingChoice!.choiceId,
      selectedOptionIds: [spike],
    },
  );
  expect(traced.trace?.sourceCardInstanceId).toBe(spike);
  expect(traced.corp.archives).toContain(spike);
  expect(traced.cardInstances[spike]?.hostedOn).toBeUndefined();
  assertReplay(starting, traced);
});

it("makes the Runner-visible score continuation identical when the Corp has zero private candidates", () => {
  const withOps = vaultPosition(5, "pool");
  const withoutOps = structuredClone(withOps);
  for (const zone of ["hq", "archives"] as const) {
    for (const instanceId of withoutOps.state.corp[zone].slice()) {
      withoutOps.state.corp[zone] = withoutOps.state.corp[zone].filter(
        (id) => id !== instanceId,
      );
      withoutOps.state.corp.rd.push(instanceId);
      withoutOps.state.cardInstances[instanceId]!.zone = {
        side: "corp",
        zone: "rd",
      };
    }
  }
  const offered = score(withOps.state, withOps.vault);
  const empty = score(withoutOps.state, withoutOps.vault);
  expect(offered.pendingChoice?.maxSelections).toBe(1);
  expect(empty.pendingChoice).toMatchObject({
    options: [],
    minSelections: 0,
    maxSelections: 0,
  });
  expect(getPlayerView(empty, "runner").pendingChoice).toBeUndefined();
  expect(empty.eventLog.at(-1)?.publicPayload).toEqual(
    offered.eventLog.at(-1)?.publicPayload,
  );
  expect(hostOperations(empty, []).eventLog.at(-1)?.publicPayload).toEqual(
    hostOperations(offered, []).eventLog.at(-1)?.publicPayload,
  );
});
