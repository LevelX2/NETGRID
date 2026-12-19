import { corpRedirectServerExposure } from "../corp/defense/server-exposure";
import { describe, expect, it, vi } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { putCorpRootInRemote } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { visibleRunnerRunContinuationBoard } from "../../../engine/src/game/view/runner-run-continuation-board";
import { corpBoardRunProjection } from "../../../engine/src/game/view/corp-board-run-projection";
import {
  aiInput,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import { sanitizeServers } from "../input-dto/servers";
import { sanitizeRunnerRunContinuationBoard } from "../input-dto/continuation-board";
import { sanitizeCorpBoardRunProjection } from "../actions/corp-board-run-projection";
import { archivesHasVisibleKnownAgenda } from "./visible-server-agenda-facts";
import { assessVisibleRunnerServerPath } from "../run-analysis/visible-run-server-path";
import { assessKnownRezzedIcePath } from "../visible-run-analysis";
import {
  findVisibleCard,
  findVisibleCorpServerCard,
} from "./visible-card-lookup";
import {
  serverForInstalledCard,
  visibleInstalledCard,
  visibleOwnDefinitionIds,
} from "./visible-action-facts";
import {
  allVisibleServerCards,
  visibleInstalledRoot,
  visibleInstalledServerCards,
} from "./visible-server-cards";

function fixture() {
  const state = createGameAfterSetup({
    seed: "ai-archives-installed-root",
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards,
        ...[624, 626, 627, 628].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  const fort = state.corp.servers.find((s) => s.id === "archives")!;
  for (const definition of [624, 626, 627, 628]) {
    const id = putCorpRootInRemote(state, definition);
    state.corp.servers.find((s) => s.id === "r1")!.root.pop();
    const card = state.cardInstances[id]!;
    if (definition <= 626) {
      fort.root.push(id);
      card.zone = { side: "corp", zone: "serverRoot", serverId: "archives" };
      card.rezzed = card.faceup = definition === 626;
    } else {
      state.corp.archives.push(id);
      card.zone = { side: "corp", zone: "archives" };
      card.faceup = definition === 627;
    }
  }
  return { state, fort };
}

describe("Archives installed root AI projection", () => {
  it("preserves separate installed cards and discards for both player views without exposing hidden identities", () => {
    const { state, fort } = fixture();
    const before = hashGameState(state);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side);
      const input = {
        ...aiInput(side, []),
        playerView: { ...view, servers: sanitizeServers(view) },
      };
      const archives = input.playerView.servers.find(
        (s) => s.id === "archives",
      )!;
      expect(archives.root.map((c) => c.definitionId)).toEqual(
        side === "corp" ? [627, 628] : [627],
      );
      expect(visibleInstalledRoot(archives).map((c) => c.definitionId)).toEqual(
        side === "corp" ? [624, 626] : [undefined, 626],
      );
      const known = visibleInstalledRoot(archives)[1]!;
      const discard = archives.root[0]!;
      expect(findVisibleCard(input, known.instanceId)?.definitionId).toBe(626);
      expect(findVisibleCard(input, discard.instanceId)?.definitionId).toBe(
        627,
      );
      expect(allVisibleServerCards(archives)).toContain(discard);
      expect(visibleInstalledServerCards(archives)).not.toContain(discard);
      expect(visibleInstalledServerCards(archives)).toContain(known);
      expect(serverForInstalledCard(input, known.instanceId)).toBe("archives");
      expect(visibleInstalledCard(input, known.instanceId)).toEqual(known);
      expect(findVisibleCorpServerCard(input, known.instanceId)?.card).toEqual(
        known,
      );
      expect(serverForInstalledCard(input, discard.instanceId)).toBeUndefined();
      expect(visibleInstalledCard(input, discard.instanceId)).toBeUndefined();
      expect(
        findVisibleCorpServerCard(input, discard.instanceId),
      ).toBeUndefined();
      if (side === "runner") {
        const hidden = visibleInstalledRoot(archives)[0]!;
        expect(hidden.known).toBe(false);
        expect(hidden.instanceId).not.toBe(fort.root[0]);
        expect(hidden.definitionId).toBeUndefined();
        expect(findVisibleCard(input, hidden.instanceId)).toBeUndefined();
        expect(findVisibleCard(input, fort.root[0]!)).toBeUndefined();
      }
    }
    expect(hashGameState(state)).toBe(before);
  });

  it("carries the same distinction through native run continuation and Corp board projections", () => {
    const { state, fort } = fixture();
    const board = visibleRunnerRunContinuationBoard(state);
    const runner = sanitizeRunnerRunContinuationBoard(
      board,
      state.stateVersion,
    ).servers.find((s) => s.id === "archives")!;
    expect(runner.root.map((c) => c.definitionId)).toEqual([627]);
    expect(visibleInstalledRoot(runner).map((c) => c.definitionId)).toEqual([
      undefined,
      626,
    ]);
    expect(visibleInstalledRoot(runner)[0]!.instanceId).not.toBe(fort.root[0]);
    const corp = sanitizeCorpBoardRunProjection(
      corpBoardRunProjection(state),
      (card) => card,
    ).servers.find((s) => s.id === "archives")!;
    expect(corp.root.map((c) => c.definitionId)).toEqual([627, 628]);
    expect(visibleInstalledRoot(corp).map((c) => c.definitionId)).toEqual([
      624, 626,
    ]);
  });

  it("counts both access zones for redirects but only installed cards for defense", () => {
    const input = aiInput("corp", []);
    const archives = server("archives");
    input.playerView.servers = [archives];
    const exposure = () =>
      corpRedirectServerExposure(input, "archives", undefined);
    const empty = exposure();
    const upgrade = visibleCard(626, "corp", "upgrade");
    archives.root = [upgrade];
    input.playerView.own.heapOrArchives = [upgrade];
    const discarded = exposure();
    expect(discarded).toBeGreaterThan(empty);
    expect(visibleInstalledRoot(archives)).toEqual([]);
    const installed = visibleCard(624, "corp", "upgrade");
    archives.archivesInstalledRoot = [installed];
    const both = exposure();
    expect(both).toBeGreaterThan(discarded);
    expect(visibleInstalledRoot(archives)).toEqual([installed]);
    const agenda = visibleCard(627, "corp", "agenda");
    archives.root = [agenda];
    input.playerView.own.heapOrArchives = [agenda];
    expect(exposure()).toBeGreaterThan(both);
  });

  it("rejects an installed Archives projection attached to another fort", () => {
    const { state } = fixture();
    const board = corpBoardRunProjection(state);
    const hq = board.servers.find((s) => s.id === "hq")!;
    hq.archivesInstalledRoot = board.servers.find(
      (s) => s.id === "archives",
    )!.archivesInstalledRoot!;
    expect(() => sanitizeCorpBoardRunProjection(board, (card) => card)).toThrow(
      "corp_board_run_projection_invalid",
    );
  });

  it("uses only the installed root for run-path assessment and does not change remote root semantics", () => {
    const upgrade = visibleCard(626, "corp", "upgrade", { rezzed: true });
    const discard = visibleCard(627, "corp", "agenda");
    const archives = {
      ...server("archives", [], [discard]),
      archivesInstalledRoot: [upgrade],
    };
    const remote = server("r1", [], [upgrade]);
    expect(visibleInstalledRoot(remote)).toEqual([upgrade]);
    expect(visibleInstalledRoot(server("archives", [], [discard]))).toEqual([]);
    const input = aiInput("runner", []);
    input.playerView.servers = [archives];
    expect(archivesHasVisibleKnownAgenda(input)).toBe(true);
    expect(visibleOwnDefinitionIds(input)).toContain(626);
    expect(visibleOwnDefinitionIds(input)).not.toContain(627);
    const assess = vi.fn<typeof assessKnownRezzedIcePath>();
    assessVisibleRunnerServerPath(input, archives, { assessKnownPath: assess });
    expect(assess.mock.calls[0]?.[3]).toEqual([upgrade]);
    assessVisibleRunnerServerPath(input, remote, { assessKnownPath: assess });
    expect(assess.mock.calls[1]?.[3]).toEqual([upgrade]);
    assessVisibleRunnerServerPath(input, server("archives", [], [discard]), {
      assessKnownPath: assess,
    });
    expect(assess.mock.calls[2]?.[3]).toEqual([]);
  });
});
