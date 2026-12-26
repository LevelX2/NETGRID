import { describe, expect, it } from "vitest";
import {
  ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
  bindChoiceSource,
  DEMO_DECKS,
  formatAccessProgramInstallRoute,
  parseAccessProgramInstallRoute,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  putCorpRootInRemote,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

describe("accessed-agenda memory reference projection", () => {
  it.each(["remote", "rd"] as const)(
    "projects the same current agenda route in %s without the opposing physical id",
    (zone) => {
      const initial = toRunnerTurn(
        createGameAfterSetup({
          seed: `access-program-memory-${zone}`,
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            cards: [
              ...DEMO_DECKS.demo_runner_001.cards,
              { id: 226, quantity: 1 },
              { id: 270, quantity: 1 },
              { id: 283, quantity: 1 },
            ],
          },
          corpDeck: {
            ...DEMO_DECKS.demo_corp_001,
            cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 8, quantity: 1 }],
          },
        }),
      );
      const first = installRunnerProgramForTest(initial, 226);
      installRunnerProgramForTest(initial, 270);
      installRunnerProgramForTest(initial, 283);
      const agenda =
        zone === "remote"
          ? putCorpRootInRemote(initial, 8)
          : putCorpCardOnTopOfRd(initial, 8);
      const server = zone === "remote" ? "r1" : "rd";
      let state = apply(
        initial,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      );
      state = apply(state, "runner", (a) => a.type === "access_card");
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "steal_agenda" &&
          a.actionId === ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
      );
      const stored = state.pendingChoice!.source;
      const native = readCompleteChoiceBindings(
        stored,
        "runner.program_install_memory",
      )!;
      expect(native.targetCardId).toBe(agenda);
      expect(
        parseAccessProgramInstallRoute(native.originalChoiceSource),
      ).toEqual({ cardId: agenda, memoryCost: 2 });
      const view = getPlayerView(state, "runner");
      const visible = readCompleteChoiceBindings(
        view.pendingChoice!.source,
        "runner.program_install_memory",
      )!;
      const ref = view.run!.accessedCard!.instanceId;
      expect(visible.targetCardId).toBe(ref);
      expect(ref).not.toBe(agenda);
      expect(
        parseAccessProgramInstallRoute(visible.originalChoiceSource),
      ).toEqual({ cardId: ref, memoryCost: 2 });
      expect(visible.originalChoiceId).toBe(
        ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
      );
      expect(view.pendingChoice!.source).not.toContain(agenda);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      expect(
        JSON.stringify(buildMatchPlayerOffer(view).pendingChoice),
      ).not.toContain(agenda);
      const publicTableChoice = getPlayerView(state, "runner", {
        publicTable: true,
      }).pendingChoice;
      expect(JSON.stringify(publicTableChoice ?? null)).not.toContain(agenda);
      expect(state.pendingChoice!.source).toBe(stored);
      const malformed = structuredClone(state);
      const foreign = malformed.corp.hq.find((id) => id !== agenda)!;
      malformed.pendingChoice!.source = bindChoiceSource(
        "runner.program_install_memory",
        {
          ...native,
          originalChoiceSource: formatAccessProgramInstallRoute(foreign, 2),
        },
      );
      expect(() => getPlayerView(malformed, "runner")).toThrow(
        "access_program_install_memory_projection_invalid",
      );
      state = applyChoice(state, "runner", `card_${first}`);
      expect(state.runner.rig.programs).toContain(agenda);
      expect(state.runner.heap).toContain(first);
      expect(state.runner.memoryUsed).toBe(4);
      expect(state.runner.scoreArea).not.toContain(agenda);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );
});
