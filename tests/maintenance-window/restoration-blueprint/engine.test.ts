import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "../../../packages/engine/src/index";
import { apply, archives, choice, installation, scored } from "./fixture";

it("puts exactly three rebuild counters on the genuinely scored agenda", () => {
  const { state, agendaId } = scored();
  expect(state.corp.scoreArea).toContain(agendaId);
  expect(state.cardInstances[agendaId]!.counters?.rebuild).toBe(3);
});
it("pays one action and one source counter, installs a public Archives upgrade, and may decline rez", () => {
  const { state, agendaId } = scored();
  const cardId = archives(state);
  const before = {
    clicks: state.corp.clicks,
    credits: state.corp.credits,
    rebuild: state.cardInstances[agendaId]!.counters?.rebuild ?? 0,
  };
  const installed = apply(state, installation(state, agendaId, cardId));
  const corpChoice = getPlayerView(installed, "corp").pendingChoice!;
  expect(corpChoice).toMatchObject({
    presentationKey: "corp_archives_root_rez",
    source: "corp.archives_root_install_rez",
    sourceCardInstanceId: agendaId,
  });
  const installedCard = getPlayerView(installed, "corp").servers
    .find((server) => server.id === "hq")!.root
    .find((card) => card.instanceId === cardId)!;
  expect(corpChoice.options.find((option) => option.id === "rez")?.metadata)
    .toMatchObject({ cardTitle: installedCard.title, targetCardInstanceId: cardId });
  expect(getPlayerView(installed, "runner").pendingChoice).toBeUndefined();
  expect(installed.corp.clicks).toBe(before.clicks - 1);
  expect(installed.corp.credits).toBe(before.credits);
  expect(installed.cardInstances[agendaId]!.counters?.rebuild).toBe(
    before.rebuild - 1,
  );
  expect(installed.corp.archives).not.toContain(cardId);
  expect(installed.cardInstances[cardId]!.zone).toEqual({
    side: "corp",
    zone: "serverRoot",
    serverId: "hq",
  });
  expect(installed.pendingChoice?.options.map((option) => option.id)).toEqual([
    "rez",
    "decline",
  ]);
  expect({
    phase: installed.phase,
    timing: installed.timingPoint,
    side: installed.activeSide,
    stateVersion: installed.stateVersion,
    choiceVersion: installed.pendingChoice?.stateVersion,
    continuation: installed.pendingChoice?.continuation?.createdAtStateVersion,
    run: Boolean(installed.run),
  }).toEqual({
    phase: "corp_action_phase",
    timing: "corp_action.main",
    side: "corp",
    stateVersion: installed.stateVersion,
    choiceVersion: installed.stateVersion,
    continuation: installed.stateVersion,
    run: false,
  });
  const declined = choice(installed, "decline");
  expect(declined.pendingChoice).toBeUndefined();
  expect(declined.cardInstances[cardId]!.rezzed).toBe(false);
});
it("uses the real normal rez owner after installation", () => {
  const { state, agendaId } = scored();
  const cardId = archives(state);
  const next = choice(
    apply(state, installation(state, agendaId, cardId)),
    "rez",
  );
  expect(next.cardInstances[cardId]!.rezzed).toBe(true);
  expect(next.cardInstances[cardId]!.faceup).toBe(true);
  expect(next.pendingChoice).toBeUndefined();
});
it("does not offer a hidden Archives card", () => {
  const { state, agendaId } = scored();
  const cardId = archives(state, 28, false);
  expect(
    getLegalActions(state, "corp").some(
      (action) =>
        action.source === agendaId && action.payload?.targetCardId === cardId,
    ),
  ).toBe(false);
});
