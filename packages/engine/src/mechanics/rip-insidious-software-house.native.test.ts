import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  installSoftwareCandidate,
  softwareHouseFixture,
  softwareHouseTranscript,
} from "../../../../tests/cards/insidious-software-house/fixture";
import { expect, it } from "vitest";

const trash = (a: ReturnType<typeof getLegalActions>[number]) =>
  a.payload?.corpAbility === "trash_software_marked_program";
const original = (f: ReturnType<typeof softwareHouseFixture>) => f.state;
function verify(
  before: ReturnType<typeof original>,
  end: ReturnType<typeof original>,
) {
  expect(validateGameState(end).ok).toBe(true);
  expect(
    replayEvents(before, end.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
}

it("quotes exactly the newly installed copy, then takes two credits but no Corp click for the marker", () => {
  const f = softwareHouseTranscript();
  expect(f.offer.pendingChoice).toMatchObject({
    source: "corp.program_install_software_marker",
    side: "corp",
    sourceCardInstanceId: f.houses[0],
    options: [{ id: "mark", value: f.second }, { id: "pass" }],
  });
  expect(f.offer.activeSide).toBe("corp");
  expect(f.offer.corp.credits).toBe(f.state.corp.credits);
  expect(f.offer.corp.clicks).toBe(f.state.corp.clicks);
  expect(getPlayerView(f.offer, "corp").pendingChoice?.options).toHaveLength(2);
  expect(f.marked.activeSide).toBe("runner");
  expect(f.marked.runner.credits).toBe(f.state.runner.credits + 1);
  expect(f.marked.runner.tags).toBe(0);
  expect(f.marked.corp.credits).toBe(2);
  expect(f.marked.corp.clicks).toBe(f.state.corp.clicks);
  expect(cardCounterAmount(f.marked, f.second, "software")).toBe(1);
  expect(cardCounterAmount(f.marked, f.installed, "software")).toBe(0);
  const passed = applyChoice(f.offer, "corp", "pass");
  expect(passed.corp.credits).toBe(4);
  expect(cardCounterAmount(passed, f.second, "software")).toBe(0);
  for (const end of [passed, f.marked]) verify(f.state, end);
});

it.each([{ credits: 1 }, { rezzed: false }])(
  "does not offer an unaffordable or unrezzed marker: %o",
  (conditions) => {
    const f = softwareHouseFixture(conditions);
    const installed = installSoftwareCandidate(f);
    expect(installed.pendingChoice).toBeUndefined();
    expect(installed.activeSide).toBe("runner");
    expect(cardCounterAmount(installed, f.second, "software")).toBe(0);
    verify(f.state, installed);
  },
);

it("revalidates tag, click, cash, marker, and current exact marked copy before a paid trash", () => {
  const f = softwareHouseTranscript();
  const corp = toCorpTurnFromRunnerMain(f.marked);
  expect(getLegalActions(corp, "corp").some(trash)).toBe(false);
  corp.runner.tags = 1;
  corp.corp.credits = 2;
  const offer = getLegalActions(corp, "corp").find(trash)!;
  expect(offer.costs).toEqual([{ clicks: 1, credits: 2 }]);
  expect(offer.payload?.targetCardId).toBe(f.second);
  expect(getLegalActions(corp, "corp").filter(trash)).toHaveLength(1);
  for (const key of ["credit", "click", "tag", "marker"] as const) {
    const changed = structuredClone(corp);
    if (key === "credit") changed.corp.credits = 1;
    if (key === "click") changed.corp.clicks = 0;
    if (key === "tag") changed.runner.tags = 0;
    if (key === "marker")
      delete changed.cardInstances[f.second]!.counters?.software;
    const stale = applyAction(changed, {
      matchId: changed.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: changed.stateVersion,
    });
    expect(stale.ok).toBe(false);
  }
  const gone = apply(corp, "corp", trash);
  expect(gone.corp.credits).toBe(0);
  expect(gone.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(gone.runner.heap).toContain(f.second);
  expect(gone.runner.rig.programs).toContain(f.installed);
  verify(corp, gone);
});

it("Electronic Registration clears the old marker and independently offers one for the same reinstalled copy", () => {
  const f = softwareHouseTranscript();
  const renewed = apply(
    f.marked,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.source &&
      a.payload?.targetCardId === f.second,
  );
  expect(renewed.runner.tags).toBe(1);
  expect(cardCounterAmount(renewed, f.second, "software")).toBe(0);
  expect(renewed.pendingChoice).toMatchObject({
    side: "corp",
    source: "corp.program_install_software_marker",
  });
  expect(renewed.pendingChoice!.options[0]?.value).toBe(f.second);
  const markedAgain = applyChoice(renewed, "corp", "mark");
  expect(markedAgain.corp.credits).toBe(0);
  expect(cardCounterAmount(markedAgain, f.second, "software")).toBe(1);
  verify(f.marked, markedAgain);
});

it("binds two rezzed sources sequentially without charging a declined source or marking another copy", () => {
  const f = softwareHouseFixture({ copies: 2, credits: 2 });
  const first = installSoftwareCandidate(f);
  expect(first.pendingChoice?.sourceCardInstanceId).toBe(f.houses[0]);
  const second = applyChoice(first, "corp", "pass");
  expect(second.pendingChoice?.sourceCardInstanceId).toBe(f.houses[1]);
  expect(second.corp.credits).toBe(2);
  const end = applyChoice(second, "corp", "mark");
  expect(end.pendingChoice).toBeUndefined();
  expect(end.corp.credits).toBe(0);
  expect(cardCounterAmount(end, f.second, "software")).toBe(1);
  expect(cardCounterAmount(end, f.installed, "software")).toBe(0);
  verify(f.state, end);
});
