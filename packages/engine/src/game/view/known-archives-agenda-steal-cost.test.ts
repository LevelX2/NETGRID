import { expect, it } from "vitest";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getPlayerView,
  hashGameState,
} from "../../index";
import { putCorpRootInRemote } from "../../test-fixtures/mechanic-smoke-fixtures";

function fixture() {
  const state = createGameAfterSetup({
    seed: "known-archives-agenda-cost",
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        { id: 62, quantity: 1 },
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
          (c) => c.id !== 62,
        ),
      ],
    },
  });
  const id = putCorpRootInRemote(state, 62);
  const remote = state.corp.servers.find((server) => server.id === "r1")!;
  remote.root = remote.root.filter((card) => card !== id);
  state.corp.archives.push(id);
  state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  state.cardInstances[id]!.faceup = true;
  return { state, id };
}
it("publishes the complete current steal cost for a public Archives agenda without mutating state", () => {
  const { state, id } = fixture(),
    before = hashGameState(state);
  const view = getPlayerView(state, "runner");
  const archives = view.servers.find((s) => s.id === "archives")!;
  // Public Archives positions count only face-up cards, never physical ids
  // or positions of unseen neighbours (hidden information contract).
  const position = state.corp.archives.filter((card) => state.cardInstances[card]!.faceup).indexOf(id);
  expect(position).toBeGreaterThanOrEqual(0);
  const publicId = `archives-${position + 1}`;
  const known = archives.root.filter((card) => card.instanceId === publicId);
  expect(known).toHaveLength(1);
  expect(known[0]).toMatchObject({ known: true, definitionId: 62 });
  expect(known[0]!.effectiveStealCostQuote).toEqual({
    stateVersion: state.stateVersion,
    serverId: "archives",
    agendaInstanceId: publicId,
    creditCost: 2,
    complete: true,
  });
  expect(archives.runnerAgendaStealCostQuote?.minimumCreditCost).toBe(0);
  expect(JSON.stringify(view)).not.toContain(JSON.stringify(id));
  expect(hashGameState(state)).toBe(before);
});
it("does not reveal a facedown Archives agenda or a Runner-only quote to the Corp", () => {
  const { state, id } = fixture();
  state.cardInstances[id]!.faceup = false;
  const runnerView = getPlayerView(state, "runner");
  const corpView = getPlayerView(state, "corp");
  const runnerArchives = runnerView.servers.find((s) => s.id === "archives")!;
  // This fixture contains just the one now concealed agenda. The public
  // view must contain neither the card nor its individual cost quote.
  expect(runnerArchives.root).toHaveLength(0);
  expect(JSON.stringify(runnerView)).not.toContain(JSON.stringify(id));
  expect(JSON.stringify(runnerView)).not.toContain("Fetal AI");
  const ownAgenda = corpView.servers.find((s) => s.id === "archives")!
    .root.find((c) => c.instanceId === id);
  expect(ownAgenda).toMatchObject({ known: true, definitionId: 62 });
  expect(ownAgenda).not.toHaveProperty("effectiveStealCostQuote");
  expect(JSON.stringify(corpView)).not.toContain("effectiveStealCostQuote");
});
