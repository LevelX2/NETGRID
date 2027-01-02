import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  quoteCorpAgendaInstallReviews,
  quoteCorpAgendaInstallRisks,
  withEngineFactFrame,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  forecastTwins,
  traceTagAtTurnExit,
} from "../../test-fixtures/corp-forecast-twins";
import { edgerunnerInstallWindowStart } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { installationKnowledge } from "./corp-agenda-install-review";
import { concealedReferenceProjection } from "./concealed-references";
import { cardsKnownToCorp } from "./corp-projection-support";

function compare(state: GameState, agenda: string) {
  const before = hashState(state);
  const offers = getLegalActions(state, "corp").filter(
    (a) => a.type === "install_card" && a.source === agenda,
  );
  expect(offers.length).toBeGreaterThan(0);
  const full = quoteCorpAgendaInstallRisks(state, offers);
  const reviews = quoteCorpAgendaInstallReviews(state, offers);
  const reversed = quoteCorpAgendaInstallReviews(state, [...offers].reverse());
  for (const offer of offers) {
    const actual = reviews.get(offer);
    const expected = full.get(offer);
    if (!actual || !expected) throw Error("missing agenda projection");
    expect(reversed.get(offer)).toStrictEqual(actual);
    if (!("installation" in actual)) {
      expect(actual).toStrictEqual(expected);
      continue;
    }
    if (!expected.complete) throw Error(expected.reason);
    const { projectedView: view, projectedServerId: site } = expected;
    expect(actual.projectedServerId).toBe(site);
    expect(actual.installation).toStrictEqual({
      stateVersion: view.stateVersion,
      agenda: view.servers
        .find((s) => s.id === site)!
        .root.find((c) => c.instanceId === agenda),
      hqIds: view.own.gripOrHq.map((c) => c.instanceId),
      own: { credits: view.own.credits, clicks: view.own.clicks },
    });
    expect(actual.runnerWindow).toStrictEqual(expected.runnerWindow);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error("installation rejected");
    const after = result.state;
    expect(
      installationKnowledge(after, concealedReferenceProjection(after, "corp")),
    ).toEqual(cardsKnownToCorp(after));
  }
  expect(hashState(state)).toBe(before);
  return [...reviews.values()];
}

function board() {
  const { initial } = edgerunnerInstallWindowStart();
  const agenda = addCorpCardToHqForTest(initial, 402, "review");
  initial.corp.credits = 20;
  initial.corp.maxHandSize = initial.corp.hq.length;
  addRezzedCorpIceForTest(initial, 449, "r1", "protected");
  addRezzedCorpRootForTest(initial, 521, "r2", "income");
  return { initial, agenda };
}

it("keeps all access facts and the actual new fort, but requires the source board for an exchange", () => {
  const { initial, agenda } = board();
  withEngineFactFrame(() => {
    for (const credits of [20, 1]) {
      initial.corp.credits = credits;
      const rows = compare(initial, agenda);
      const short = rows.filter((q) => "installation" in q);
      expect(short.map((q) => q.targetServerId).sort()).toEqual([
        "new_remote",
        "r1",
      ]);
      for (const q of short) expect(q.installation.own.credits).toBe(credits);
      const full = rows.find((q) => q.targetServerId === "r2");
      expect(full).toMatchObject({
        complete: true,
        projectedView: { side: "corp" },
      });
      if (!full?.complete || !("projectedView" in full))
        throw Error("missing exchange");
      expect(
        full.projectedView.own.heapOrArchives.some(
          (c) => c.definitionId === 521,
        ),
      ).toBe(true);
    }
  });
});

it.each(["discard", "restricted", "obligation"])(
  "keeps full %s evidence",
  (mode) => {
    const { initial, agenda } = board();
    if (mode === "discard")
      initial.corp.maxHandSize = initial.corp.hq.length - 2;
    if (mode === "restricted") {
      const source = addRezzedCorpRootForTest(initial, 652, "r3", "credit");
      initial.corpTemporaryInstallRezCredits = {
        sourceCardInstanceId: source,
        sourceDefinitionId: 652,
        remaining: 2,
        usableFor: "corp_install_or_rez",
        returnUnusedAtTurnEnd: true,
      };
    }
    if (mode === "obligation") initial.activeObligationDebtCount = 1;
    const rows = compare(initial, agenda);
    expect(rows.every((q) => !("installation" in q))).toBe(true);
    expect(rows.find((q) => q.targetServerId === "new_remote")?.complete).toBe(
      true,
    );
  },
);

it("retains a concealed resource slot and stops before a possible hidden reaction", () => {
  const { left, right } = forecastTwins();
  const rows = [left.before, right.before].map((state) => {
    const agenda = addCorpCardToHqForTest(state, 402, "twin");
    state.corp.maxHandSize = state.corp.hq.length;
    const simple = compare(state, agenda).find(
      (q) => q.targetServerId === "new_remote",
    );
    expect(simple).toHaveProperty("installation");
    const hidden = compare(traceTagAtTurnExit(state), agenda).find(
      (q) => q.targetServerId === "new_remote",
    );
    expect(hidden).toMatchObject({
      complete: true,
      projectedView: { side: "corp" },
      runnerWindow: { complete: false, reason: "information_boundary" },
    });
    return { simple, hidden };
  });
  expect(rows[0]).toStrictEqual(rows[1]);
});
