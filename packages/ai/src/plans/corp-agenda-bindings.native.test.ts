import {
  createCorpTurnForecast,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { currentTurnPlanningInvocationVariants } from "./corp-turn-planner-shadow";
import { agendaAfterIce } from "./corp-agenda-after-ice";

function position(scoring: boolean) {
  const initial = createGameAfterSetup({
    seed: "corp-agenda-targets",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: 427, quantity: 1 },
        { id: 432, quantity: 2 },
        { id: 450, quantity: 1 },
        { id: 449, quantity: 28 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = apply(
    initial,
    offered(initial, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(450)
    .withCorpCredits(10)
    .withCorpRemoteRoot("r1", scoring ? 427 : 432, scoring ? 6 : 0)
    .withCorpRemoteRoot("r2", scoring ? 432 : 427, scoring ? 4 : 0);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it("keeps the existing recipient behind its ICE and refuses a missing or displaced recipient", () => {
  const state = position(false),
    input = nativeInput(state, "corp");
  const head = offered(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === "r1",
  );
  const q = createCorpTurnForecast(state, true).start(head.actionId);
  if (!q.known) throw Error(q.reason);
  const agendaAt = (id: string) =>
    input.playerView.servers.find((s) => s.id === id)!.root[0]!.instanceId;
  const entry: Parameters<typeof agendaAfterIce>[1] = {
    recipient: { agenda: agendaAt("r1"), site: "r1" },
    binding: {
      action: head.actionId,
      need: "score-protection:agenda:original:new_remote",
    },
    option: {
      role: "score",
      provider: "defense",
      defense: { kind: "score_protection_install" },
      score: {
        phase: "hold_safekept_agenda",
        points: 4,
        afterDefense: { clicks: 2, credits: 1 },
      },
    },
  };
  const check = (e = entry, view = q.view) =>
    agendaAfterIce(input, e, head, view, q.continuations);
  expect(check()).toBeUndefined();
  const advancing = {
    ...entry,
    option: {
      ...entry.option,
      score: { ...entry.option.score!, phase: "advance_agenda" as const },
    },
  };
  expect(check(advancing)).toBeUndefined();
  const fail = "corp_agenda_followup:unbound_project";
  expect(() =>
    check({ ...advancing, recipient: { agenda: agendaAt("r2"), site: "r1" } }),
  ).toThrow(fail);
  expect(() =>
    check({
      ...entry,
      option: {
        ...entry.option,
        score: { ...entry.option.score!, phase: "install_agenda" },
      },
    }),
  ).toThrow(fail);
  expect(
    check({
      ...entry,
      option: { ...entry.option, defense: null, score: null },
    }),
  ).toBeUndefined();
  expect(() =>
    check({ ...entry, option: { ...entry.option, score: null } }),
  ).toThrow(fail);
  expect(() => check({ ...entry, recipient: undefined })).toThrow(fail);
  expect(() =>
    check({ ...entry, recipient: { agenda: agendaAt("r2"), site: "r1" } }),
  ).toThrow(fail);
  expect(() =>
    check({ ...entry, binding: { ...entry.binding, action: "stale" } }),
  ).toThrow(fail);
  expect(() =>
    check(entry, {
      ...q.view,
      servers: q.view.servers.map((s) =>
        s.id === "r1" ? { ...s, root: [] } : s,
      ),
    }),
  ).toThrow(fail);
  const after = apply(state, head);
  expect(after.corp.servers.find((s) => s.id === "r1")!.root).toContain(
    agendaAt("r1"),
  );
  expect(after.corp.servers.find((s) => s.id === "r1")!.ice).toContain(
    head.source,
  );
  expect(validateGameState(after).ok).toBe(true);
  assertReplay(state, after);
});

it("distinguishes every legal score effect target from the agenda site and ordinary scoring", () => {
  const state = position(true),
    input = nativeInput(state, "corp");
  const actions = input.legalActions.filter((a) => a.type === "score_agenda");
  const candidates = buildActionSemanticCandidates({
    legalActions: actions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
  });
  const servers = state.corp.servers.map((s) => s.id);
  expect(
    actions
      .map((action) => action.payload?.selectedServerId ?? "ordinary")
      .sort(),
  ).toEqual([...servers, "ordinary"].sort());
  const seen = new Set<string>();
  for (const action of actions) {
    const candidate = candidates.find((c) => c.actionId === action.actionId)!;
    const calls = currentTurnPlanningInvocationVariants({
      action,
      candidate,
      selectedChoices: undefined,
      stateIdentity: {
        stateVersion: state.stateVersion,
        sideSafePlanningFingerprint: "score-targets",
      },
    });
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    seen.add(call.invocationKey);
    const target = action.payload?.selectedServerId;
    expect(call.boundTargets.flatMap((t) => t.values)).toEqual(
      target ? [{ kind: "server", id: target }] : [],
    );
    expect(
      candidate.targetContext?.selectedTargets
        .filter((t) => t.targetKind === "server")
        .map((t) => t.targetId) ?? [],
    ).toEqual(target ? [target] : []);
    const after = apply(state, action);
    expect(validateGameState(after).ok).toBe(true);
    assertReplay(state, after);
  }
  expect(seen.size).toBe(actions.length);
});
