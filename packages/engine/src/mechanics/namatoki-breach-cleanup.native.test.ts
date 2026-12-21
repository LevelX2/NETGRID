import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  addRezzedCorpRootForTest,
  passRootRezWindowBeforeAccessIfOpen,
} from "../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";

const plaza = 573;
const rockerboy = 549;
const siren = 132;
const redHerrings = 578;

it.each([false, true])(
  "drops only the exact pending roots removed by two Namatoki cleanups (surviving upgrade: %s)",
  (withUpgrade) => {
    let state = createGameAfterSetup({ seed: "two-namatoki-cleanups" });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 20;
    const add = (definitionId: number, tag: string) =>
      addRezzedCorpRootForTest(state, definitionId, "r1", tag);
    const first = add(plaza, "plaza-first");
    const kept = add(rockerboy, "rockerboy-kept");
    const second = add(plaza, "plaza-second");
    const removed = add(rockerboy, "rockerboy-removed");
    const removedLast = add(siren, "siren-removed");
    const upgrade = withUpgrade ? add(redHerrings, "upgrade-kept") : undefined;
    for (const id of [removed, removedLast]) {
      state.cardInstances[id]!.rezzed = false;
      state.cardInstances[id]!.faceup = false;
    }
    const before = state;
    const access = (id: string) => {
      state = passRootRezWindowBeforeAccessIfOpen(state);
      state = apply(state, "runner", (a) => a.type === "access_card");
      expect(state.run?.accessedCardId).toBe(id);
    };
    const cleanup = (id: string) => {
      state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
      const choice = state.pendingChoice;
      expect(choice).toMatchObject({
        source: "card_implementation.fort_capacity_cleanup",
        side: "corp",
      });
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      const option = choice?.options.find((o) => o.value === id);
      if (!option) throw Error(`Missing cleanup choice for ${id}`);
      state = applyChoice(state, "corp", option.id);
      expect(state.corp.archives).toContain(id);
      for (const side of ["corp", "runner"] as const) {
        expect(
          getPlayerView(state, side).publicEvents.at(-1)?.publicPayload
            .resolvedEffects,
        ).toContainEqual(
          expect.objectContaining({
            kind: "trash_card",
            reason: "fort_capacity_exceeded",
            sourceDefinitionId: plaza,
            cardDefinitionId: state.cardInstances[id]?.definitionId,
          }),
        );
      }
    };
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    access(first);
    cleanup(removed);
    expect(
      state.run?.breach?.queue.find((entry) => entry.cardInstanceId === removed)
        ?.status,
    ).toBe("skipped");
    access(kept);
    state = apply(state, "runner", (a) => a.type === "decline_trash");
    access(second);
    cleanup(removedLast);
    if (upgrade) {
      expect(
        state.run?.breach?.accessedSummaries.map((entry) => entry.status),
      ).toEqual(["trashed", "declined", "trashed"]);
      expect(
        state.run?.breach?.queue[state.run.breach.currentIndex]?.cardInstanceId,
      ).toBe(upgrade);
      for (const side of ["corp", "runner"] as const) {
        expect(
          getPlayerView(state, side).run?.breach?.accessProgress,
        ).toMatchObject({
          serverCardsAccessed: 3,
          serverCardsTotal: 4,
        });
      }
      access(upgrade);
      state = apply(state, "runner", (a) => a.type === "decline_trash");
    }

    expect(state.run).toBeUndefined();
    expect(state.timingPoint).toBe("runner_action.main");
    expect(state.corp.servers.find((s) => s.id === "r1")?.root).toEqual(
      upgrade ? [kept, upgrade] : [kept],
    );
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "access_card" || a.type === "trash_accessed_card",
      ),
    ).toBe(false);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side, {
        publicEventLimit: 20,
      }).publicEvents.filter((e) => e.stateVersionAfter > before.stateVersion);
      const accessEvents = events.filter(
        (e) => e.publicPayload.actionType === "access_card",
      );
      expect(accessEvents).toHaveLength(upgrade ? 4 : 3);
      expect(JSON.stringify(accessEvents)).not.toContain(removed);
      expect(JSON.stringify(accessEvents)).not.toContain(removedLast);
    }
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok && hashState(replay.state)).toBe(hashState(state));
  },
);
