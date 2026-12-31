import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import type { CardInstance, CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fundedReclamation,
  priorityWithScrapEater,
} from "../../test-fixtures/scored-agenda-continuations";

it.each([true, false])(
  "preserves the Scrap Eater choice after Priority Requisition (host %s)",
  (host) => {
    const { start, ice, target } = priorityWithScrapEater();
    const scored = apply(start, "corp", (a) => a.type === "score_agenda");
    const option = scored.pendingChoice!.options.find((o) =>
      o.id.startsWith("rez_" + ice + "_"),
    )!;
    const rezzed = applyChoice(scored, "corp", option.id);
    expect(rezzed.pendingChoice).toMatchObject({
      source: "corp.archives_ice_host_rez",
      sourceCardInstanceId: ice,
      side: "corp",
    });
    expect(rezzed.cardInstances[ice]?.rezzed).toBe(true);
    const event = rezzed.eventLog.at(-1)!.publicPayload;
    expect(event).toMatchObject({
      scoredAgendaFreeRezSourceDefinitionId: 424,
      scoredAgendaFreeRezPosition: 0,
      scoredAgendaFreeRezTargetDefinitionId: 1319,
      archivesIceHostChoiceOpened: true,
    });
    expect(event).not.toHaveProperty("scoredAgendaFreeRezTarget");
    expect(rezzed.corp.credits).toBe(scored.corp.credits);
    expect(
      getPlayerView(rezzed, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const done = applyChoices(rezzed, "corp", host ? ["card_" + target] : []);
    expect(done.pendingChoice).toBeUndefined();
    expect(done.cardInstances[target]?.hostedOn).toBe(host ? ice : undefined);
    expect(done.corp.archives.includes(target)).toBe(!host);
    expect(done.corp.credits).toBe(scored.corp.credits);
    assertCorpDiscardReplay(start, done);
  },
);

it.each([
  [439, false, 1],
  [441, true, 1],
  [441, false, 0],
] as const)(
  "uses the Government Contract remainder after Data Fort Reclamation (ICE %i, second install %s)",
  (first, second, paid) => {
    const { start, firstIce, next, funded } = fundedReclamation(first);
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    const scored = apply(funded, "corp", (a) => a.type === "score_agenda");
    const installed = applyChoices(
      scored,
      "corp",
      (second ? [firstIce, next] : [firstIce]).map((id) => "card_" + id),
    );
    const rezzed = applyChoice(
      installed,
      "corp",
      installed.pendingChoice!.options[0]!.id,
    );
    expect(rezzed.cardInstances[firstIce]?.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(funded.corp.credits - paid);
    expect(rezzed.corpTemporaryInstallRezCredits?.remaining).toBe(3 - paid);
    expect(rezzed.eventLog.at(-1)?.publicPayload).toMatchObject({
      corpCreditsSpent: paid,
      temporaryCreditsSpent: 10,
    });
    const done = second ? applyChoices(rezzed, "corp", []) : rezzed;
    expect(done.pendingChoice).toBeUndefined();
    if (second) expect(done.cardInstances[next]?.rezzed).toBe(false);
    expect(done.corp.credits).toBe(funded.corp.credits - paid);
    const ended = apply(done, "corp", (a) => a.type === "end_turn");
    expect(ended.corpTemporaryInstallRezCredits).toBeUndefined();
    expect(ended.corp.credits).toBe(start.corp.credits);
    assertCorpDiscardReplay(start, ended);
  },
);

function publicAgendaFixture(): GameState {
  // A controlled public main-action position; no played setup or private draw.
  const state = createGameAfterSetup({ seed: "u25-public-scored-agenda" });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 3;
  state.corp.credits = 10;
  return state;
}
function publicCard(state: GameState, suffix: string, definitionId: number, zone: CardInstance["zone"], advancement = 0): CardInstanceId {
  const instanceId = ("u25-" + suffix) as CardInstanceId;
  state.cardInstances[instanceId] = {
    instanceId, definitionId, owner: "corp", controller: "corp", zone,
    faceup: true, rezzed: true, advancementCounters: advancement, strengthModifier: 0,
  };
  return instanceId;
}
function performPublic(state: GameState, action: LegalAction, selected?: string) {
  const result = applyAction(state, { matchId: state.matchId, side: action.side,
    actionId: action.actionId, clientKnownStateVersion: state.stateVersion,
    ...(selected ? { selectedChoices: { choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [selected] } } : {}) });
  if (!result.ok) throw Error(result.error.message);
  return result;
}

it("runs ordinary public scored-agenda current mark continuation and replay", () => {
  const start = publicAgendaFixture();
  const ice = publicCard(start, "ice", 444, { side: "corp", zone: "serverIce", serverId: "rd" });
  const agenda = publicCard(start, "agenda", 416, { side: "corp", zone: "serverRoot", serverId: "r1" }, 5);
  start.corp.servers.find(s => s.id === "rd")!.ice.push(ice);
  start.corp.servers.push({ id: "r1", kind: "remote", label: "Remote 1", ice: [], root: [agenda] });
  const score = getLegalActions(start, "corp").find(a => a.type === "score_agenda" && a.payload?.cardId === agenda)!;
  const scored = performPublic(start, score);
  expect(scored.state.pendingChoice).toMatchObject({ visibility: "public", side: "corp" });
  const selection = scored.state.pendingChoice!.options.find(o => o.value === ice)!;
  const action = getLegalActions(scored.state, "corp").find(a => a.type === "resolve_choice")!;
  const resolved = performPublic(scored.state, action, selection.id);
  expect(resolved.state.pendingChoice).toBeUndefined();
  expect(resolved.state.cardInstances[ice]!.counters?.mark).toBe(1);
  for (const viewer of ["corp", "runner"] as const) {
    const visible = getPlayerView(resolved.state, viewer);
    expect(visible.publicEvents.at(-1)?.publicPayload).toMatchObject({
      abilityId: "scored_rezzed_ice_mark_modifier", targetIceDefinitionId: 444, strengthBonus: 1,
    });
  }
  const replay = replayEvents(start, resolved.state.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(resolved.state));
});

it("runs ordinary public scored-agenda credit action with actual receipt and replay", () => {
  const start = publicAgendaFixture();
  const agenda = publicCard(start, "retreat", 407, { side: "corp", zone: "scoreArea" });
  start.corp.scoreArea.push(agenda);
  start.cardInstances[agenda]!.counters = { mark: 1 };
  const action = getLegalActions(start, "corp").find(a => a.source === agenda &&
    a.payload?.agendaAbility === "scored_agenda_credit_until_install_or_rez")!;
  const resolved = performPublic(start, action);
  expect(resolved.state.pendingChoice).toBeUndefined();
  expect(resolved.state.corp.credits).toBe(12);
  for (const viewer of ["corp", "runner"] as const) {
    const event = getPlayerView(resolved.state, viewer).publicEvents.at(-1)?.publicPayload;
    expect(event).toMatchObject({ gainedCredits: 2, corpCreditsAfter: 12 });
  }
  const replay = replayEvents(start, resolved.state.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(resolved.state));
});
