import { expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

it.each([
  [462, true],
  [456, false],
] as const)(
  "runs after installing the killer and matches the printed subtype (%i)",
  (ice, matches) => {
    let s = createGameAfterSetup({
      seed: "rip-autoping-" + ice,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1180, quantity: 1 }],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: ice, quantity: 1 }],
      },
    });
    s = apply(s, "corp", (a) => a.type === "mandatory_draw");
    s = toRunnerTurnFromCorpMain(s);
    s.runner.credits = 6;
    s.runner.clicks = 1;
    s.corp.credits = 12;
    const source = moveRunnerCardCopyToGrip(s, 1180);
    const target = putCorpIceOnServer(s, "rd", ice);
    const installed = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    expect(installed.runner).toMatchObject({ credits: 3, clicks: 0 });
    expect(installed.runner.rig.programs).toContain(source);
    expect(installed.runner.grip).not.toContain(source);
    expect(
      getLegalActions(installed, "runner")
        .map((a) => a.payload?.serverId)
        .sort(),
    ).toEqual(["archives", "hq", "rd"]);
    expect(
      getPlayerView(installed, "runner").servers.find((x) => x.id === "rd")
        ?.ice[0]?.known,
    ).toBe(false);
    let next = apply(
      installed,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(next.runner.clicks).toBe(0);
    next = apply(next, "corp", (a) => a.type === "rez_ice" && a.source === target);
    expect(next.run?.attackedServerId).toBe("rd");
    expect(next.run?.encounteredIceId).toBe(target);
    const breaks = () =>
      getLegalActions(next, "runner").filter(
        (a) => a.type === "break_subroutine" && a.source === source,
      );
    expect(breaks()).toHaveLength(0);
    if (matches) {
      const boost = getLegalActions(next, "runner").find(
        (a) => a.type === "pump_breaker" && a.source === source,
      )!;
      expect(boost.costs[0]?.credits).toBe(1);
      next = apply(next, "runner", (a) => a.actionId === boost.actionId);
      expect(breaks()).toHaveLength(2);
      expect(breaks().every((a) => a.costs[0]?.credits === 2)).toBe(true);
      const selected = breaks().find((a) => a.payload?.iceId === target && a.payload?.subroutineIndex === 0);
      expect(selected).toBeDefined();
      const id = selected!.actionId;
      next = apply(next, "runner", (a) => a.actionId === id);
      expect(next.runner.credits).toBe(0);
      expect(next.run?.brokenSubroutineIndexes).toEqual([0]);
      expect(breaks()).toHaveLength(0);
    }
    const replay = replayEvents(s, next.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  },
);
