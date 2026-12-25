import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";

const first = 408; // Corporate War
const second = 415; // Hostile Takeover
const wall = 449; // Data Wall

function opening(protectedFort: boolean) {
  const standard = ORIGINALSET_DEFAULT_DECKS.corp;
  const ids = [first, second, wall];
  const start = createGameAfterSetup({
    seed: "native-empty-fort-after-score",
    corpDeck: {
      ...standard,
      cards: [
        ...standard.cards.filter((card) => !ids.includes(card.id)),
        ...ids.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  const fixture = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot(
      "r1",
      first,
      CARD_DEFINITIONS_BY_ID[first]!.advancementRequirement!,
    )
    .withCorpCardInHq(second)
    .withCorpCredits(12);
  if (protectedFort) fixture.withRezzedCorpIceOnServer("r1", wall);
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

it.each([true, false])(
  "refreshes the second agenda's install after scoring (remaining ICE %s)",
  (protectedFort) => {
    const initial = opening(protectedFort);
    const old = initial.corp.servers.find((s) => s.id === "r1")!;
    const [agendaA] = old.root;
    const [ice] = old.ice;
    const [agendaB] = initial.corp.hq;
    const prior = read(initial, "corp", "install_card", agendaB, "new_remote");
    const scored = play(
      initial,
      read(initial, "corp", "score_agenda", agendaA),
    );
    expect(scored.corp.scoreArea).toContain(agendaA);

    const corp = getPlayerView(scored, "corp");
    const runner = getPlayerView(scored, "runner");
    for (const view of [corp, runner]) {
      const fort = view.servers.find((s) => s.id === old.id);
      if (protectedFort) {
        expect(fort?.root).toEqual([]);
        const nativeIce = scored.cardInstances[ice!]!;
        const visibleIce = view === corp ? ice : nativeIce.publicInstallation;
        expect(visibleIce).toBeDefined();
        if (view === runner) expect(visibleIce).not.toBe(ice);
        expect(fort?.ice).toMatchObject([
          { instanceId: visibleIce, definitionId: wall, rezzed: true },
        ]);
      } else expect(fort).toBeUndefined();
    }

    expect(
      actions(scored, "corp", "install_card", agendaB, old.id),
    ).toHaveLength(protectedFort ? 1 : 0);
    const freshNew = read(
      scored,
      "corp",
      "install_card",
      agendaB,
      "new_remote",
    );
    const selected = protectedFort
      ? read(scored, "corp", "install_card", agendaB, old.id)
      : freshNew;
    expect(freshNew.costs).toEqual([{ clicks: 1 }]);
    expect(selected.costs).toEqual(freshNew.costs);
    expect(freshNew.expiresAtStateVersion).not.toBe(
      prior.expiresAtStateVersion,
    );

    const before = hashState(scored);
    const stale = applyAction(scored, {
      matchId: scored.matchId,
      side: "corp",
      actionId: prior.actionId,
      clientKnownStateVersion: prior.expiresAtStateVersion,
    });
    expect(stale).toMatchObject({
      ok: false,
      error: { code: "ERR_STALE_STATE" },
    });
    expect(hashState(scored)).toBe(before);

    const installed = play(scored, selected);
    const site = installed.corp.servers.find((s) => s.root.includes(agendaB!))!;
    expect(site.ice).toEqual(protectedFort ? [ice] : []);
    if (protectedFort) expect(site.id).toBe(old.id);
    else {
      expect(scored.corp.servers.some((s) => s.kind === "remote")).toBe(false);
      expect(selected.payload?.serverId).toBe("new_remote");
      // The first free canonical label can be recycled; there was no fort to reuse.
      expect(site.id).toBe(old.id);
    }
    expect(installed.corp.credits).toBe(scored.corp.credits);
    expect(installed.corp.clicks).toBe(scored.corp.clicks - 1);
    verifyReplay(initial, installed);
  },
);
