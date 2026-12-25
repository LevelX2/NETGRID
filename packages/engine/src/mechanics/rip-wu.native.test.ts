import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { RandomPurposeCode } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  RUNNER_START_RD_VIEW,
  RUNNER_START_RD_SHUFFLE,
} from "../game/turn/runner-start-private-inspection";
import { beginWu, wu, wuFixture } from "../../../../tests/cards/wu/fixture";

type State = ReturnType<typeof wuFixture>["state"];
function replay(s: State, out: State) {
  expect(
    replayEvents(s, out.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(out));
}
function visibleChoices(s: State, side: "runner" | "corp") {
  return getPlayerView(s, side).pendingChoice?.options;
}
function chooseSource(s: State, source: string) {
  const option = s.pendingChoice!.options.find((o) => o.value === source)!;
  expect(option).toBeDefined();
  return applyChoice(s, "runner", option.id);
}
it.each([
  [1, 8, 1],
  [2, 8, 2],
  [3, 1, 1],
  [2, 0, 0],
])(
  "shows %s Wu copies among %s R&D cards as the first %s private cards",
  (copies, rdLimit, count) => {
    const f = wuFixture({ copies, rdLimit, corpCredits: 0 });
    const viewed = beginWu(f);
    if (!count) {
      expect(viewed.pendingChoice).toBeUndefined();
      expect(viewed.corp.rd).toEqual([]);
      return;
    }
    expect(viewed.pendingChoice?.source).toBe(RUNNER_START_RD_VIEW);
    expect(visibleChoices(viewed, "corp")).toBeUndefined();
    const cards = visibleChoices(viewed, "runner")!.filter(
      (o) => o.selectable === false,
    );
    expect(cards.map((o) => o.card?.instanceId)).toEqual(
      Array.from({ length: count }, (_, i) => "inspection-" + (i + 1)),
    );
    for (const id of f.rdTop.slice(0, count))
      expect(JSON.stringify(getPlayerView(viewed, "runner"))).not.toContain(id);
    const finished = applyChoice(viewed, "runner", "done");
    expect(finished.pendingChoice).toBeUndefined();
    expect(finished.corp.rd).toEqual(f.state.corp.rd);
    expect(finished.randomCounter).toBe(f.state.randomCounter);
    expect(
      getPlayerView(finished, "runner").own.runnerRdPreview?.map(
        (c) => c.instanceId,
      ),
    ).toEqual(Array.from({ length: count }, (_, i) => "inspection-" + (i + 1)));
    expect(getPlayerView(finished, "corp").own.runnerRdPreview).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const evt = getPlayerView(finished, side).publicEvents.at(-1)!;
      expect(evt.publicPayload).toMatchObject({
        sourceDefinitionId: wu,
        runnerInspectionCount: count,
        runnerInspectionZone: "rd",
        runnerRdInspectionShuffleOffered: false,
      });
      for (const id of f.rdTop) expect(JSON.stringify(evt)).not.toContain(id);
    }
    replay(f.state, finished);
  },
);

it("splits the private review from the Corp shuffle, actually spends exactly one credit, and validates the alternative and stale offer", () => {
  const f = wuFixture({ corpCredits: 1 });
  const viewed = beginWu(f);
  const reaction = applyChoice(viewed, "runner", "done");
  expect(reaction.pendingChoice).toMatchObject({
    side: "corp",
    source: RUNNER_START_RD_SHUFFLE,
    presentationKey: "corp_shuffle_rd_after_runner_inspection",
  });
  const options = visibleChoices(reaction, "corp")!;
  expect(options.map((o) => o.id)).toEqual(["shuffle", "decline"]);
  expect(options[0]?.metadata).toMatchObject({ creditCost: 1, amount: 2 });
  expect(getPlayerView(reaction, "corp").own.runnerRdPreview).toBeUndefined();
  expect(reaction.corp.rd).toEqual(f.state.corp.rd);
  for (const id of f.rdTop) expect(JSON.stringify(options)).not.toContain(id);
  const declined = applyChoice(reaction, "corp", "decline");
  expect(declined.corp.credits).toBe(1);
  expect(declined.corp.rd).toEqual(f.state.corp.rd);
  expect(
    getPlayerView(declined, "runner").own.runnerRdPreview?.map(
      (c) => c.instanceId,
    ),
  ).toEqual(["inspection-1", "inspection-2"]);
  const changed = structuredClone(declined);
  [changed.corp.rd[0], changed.corp.rd[1]] = [
    changed.corp.rd[1]!,
    changed.corp.rd[0]!,
  ];
  expect(getPlayerView(changed, "runner").own.runnerRdPreview).toBeUndefined();
  const paid = applyChoice(reaction, "corp", "shuffle");
  expect(paid.corp.credits).toBe(0);
  expect(paid.corp.clicks).toBe(reaction.corp.clicks);
  expect(paid.corp.rd.slice().sort()).toEqual(f.state.corp.rd.slice().sort());
  expect(paid.corp.rd).not.toEqual(f.state.corp.rd);
  const poor = structuredClone(reaction);
  poor.corp.credits = 0;
  const stale = getLegalActions(reaction, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(poor, {
      matchId: poor.matchId,
      side: "corp",
      clientKnownStateVersion: poor.stateVersion,
      actionId: stale.actionId,
      idempotencyKey: "wu-credit-changed",
      selectedChoices: {
        choiceId: poor.pendingChoice!.choiceId,
        selectedOptionIds: ["shuffle"],
      },
    }).ok,
  ).toBe(false);
  expect(paid.randomCounter).toBe(
    reaction.randomCounter + reaction.corp.rd.length - 1,
  );
  expect(
    paid.randomDrawRecords
      .slice(reaction.randomDrawRecords.length)
      .every(
        (r) =>
          r.purpose[0] === RandomPurposeCode.CorpShuffleAfterRunnerRdInspection,
      ),
  ).toBe(true);
  expect(getPlayerView(paid, "runner").own.runnerRdPreview).toBeUndefined();
  expect(getPlayerView(paid, "corp").own.runnerRdPreview).toBeUndefined();
  const rejected = getLegalActions(reaction, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(paid, {
      matchId: paid.matchId,
      side: "corp",
      clientKnownStateVersion: reaction.stateVersion,
      actionId: rejected.actionId,
      idempotencyKey: "wu-old-shuffle",
      selectedChoices: {
        choiceId: reaction.pendingChoice!.choiceId,
        selectedOptionIds: ["shuffle"],
      },
    }).ok,
  ).toBe(false);
  for (const s of [paid, declined]) replay(f.state, s);
});

it.each([
  [true, true],
  [false, false],
  [false, true],
] as const)(
  "resumes actual Chuck Lie and Weasel start effects without conflating knowledge (Wu first %s, shuffle %s)",
  (wuFirst, shuffle) => {
    const f = wuFixture({ mixed: true });
    let s = beginWu(f);
    const doWu = () => {
      s = chooseSource(s, f.wuIds[0]!);
      expect(s.pendingChoice?.source).toBe(RUNNER_START_RD_VIEW);
      s = applyChoice(s, "runner", "done");
      expect(s.pendingChoice?.source).toBe(RUNNER_START_RD_SHUFFLE);
      s = applyChoice(s, "corp", shuffle ? "shuffle" : "decline");
    };
    const doChuck = () => {
      s = chooseSource(s, f.chuckIds[0]!);
      s = applyChoices(s, "corp", [`card_${f.hiddenAgenda}`]);
      expect(visibleChoices(s, "runner")?.[0]?.card?.instanceId).toBe(
        "inspection-1",
      );
      expect(JSON.stringify(getPlayerView(s, "runner"))).not.toContain(f.hiddenAgenda);
      s = applyChoice(s, "runner", "done");
    };
    if (wuFirst) {
      doWu();
      doChuck();
      if (
        s.pendingChoice?.source !== "runner_start.private_inspection_stack_view"
      )
        s = chooseSource(s, f.weaselIds[0]!);
      s = applyChoice(s, "runner", "done");
    } else {
      s = chooseSource(s, f.weaselIds[0]!);
      s = applyChoice(s, "runner", "done");
      doChuck();
      if (s.pendingChoice?.source === RUNNER_START_RD_VIEW) {
        s = applyChoice(s, "runner", "done");
        s = applyChoice(s, "corp", shuffle ? "shuffle" : "decline");
      } else doWu();
    }
    expect(s.pendingChoice).toBeUndefined();
    expect(s.runner.stack).toEqual(f.state.runner.stack);
    expect(
      getPlayerView(s, "runner").own.runnerStackPreview?.[0]?.instanceId,
    ).toBe(f.top);
    expect(
      getPlayerView(s, "runner").own.runnerRdPreview?.[0]?.instanceId,
    ).toBe(shuffle ? undefined : "inspection-1");
    expect(getPlayerView(s, "corp").own.runnerRdPreview).toBeUndefined();
    replay(f.state, s);
  },
);

it("permits paid Corp trash of a chosen Wu and lowers only the next Wu preview", () => {
  const f = wuFixture({ corpCredits: 1 });
  const offer = getLegalActions(f.state, "corp").find(
    (a) => a.source === f.wuIds[1] && a.type === "trigger_ability",
  )!;
  expect(offer.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const removed = apply(f.state, "corp", (a) => a.actionId === offer.actionId);
  expect(removed.runner.heap).toContain(f.wuIds[1]);
  expect(removed.corp.credits).toBe(0);
  const looked = beginWu({ ...f, state: removed });
  expect(
    visibleChoices(looked, "runner")?.filter((o) => o.selectable === false),
  ).toHaveLength(1);
});

it("installs from Grip at exactly one credit and does not install at zero", () => {
  const f = wuFixture({ copies: 0 });
  const runner = beginWu(f);
  const instance = "wu-install-from-grip";
  addRunnerHandCard(runner, instance, wu);
  runner.runner.credits = 0;
  const install = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.type === "install_card" && a.source === instance;
  expect(getLegalActions(runner, "runner").some(install)).toBe(false);
  runner.runner.credits = 1;
  const installed = apply(runner, "runner", install);
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.rig.resources).toContain(instance);
  expect(installed.pendingChoice).toBeUndefined();
  replay(runner, installed);
});
