import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { visibleRunnerTraceSupportQuote } from "../game/view/visible-runner-trace-support-quote";
import { bakdoor, nextRobertoRunnerTurn, roberto, robertoFixture, robertoIncomeAndTrashFixture, robertoTrash, traceThroughToSelectedBaseLink } from "../../../../tests/cards/roberto-obvious-hacker/fixture";
import { preventSubroutine } from "../../../../tests/cards/inside-information/fixture";

const replay = (before: GameState, after: GameState) => {
  expect(validateGameState(after).ok).toBe(true);
  expect(replayEvents(before, after.eventLog.slice(before.eventLog.length)).actualFinalStateHash).toBe(hashState(after));
};
const breaks = (state: GameState, source: string) => getLegalActions(state, "runner").filter((a) => a.type === "break_subroutine" && a.source === source);
const visibleOptions = (s: GameState) => visibleRunnerTraceSupportQuote(s).baseLinkOptions;

it("blocks the true copied Trace break, not prevention or native Trace participation", () => {
  const normal = robertoFixture(0);
  expect(breaks(normal.copied, normal.raptor).map((a) => a.payload?.subroutineIndex)).toContain(0);
  const f = robertoFixture();
  expect(breaks(f.copied, f.raptor)).toEqual([]);
  const projected = getPlayerView(f.copied, "runner").run!.encounteredIce!.effectiveRunQuote!;
  expect(projected.subroutines).toEqual([expect.objectContaining({ type: "initiate_trace", runnerBreakProhibited: true })]);
  const stopped = apply(f.copied, "runner", (a) => a.source === f.interna && a.payload?.runnerAbility === preventSubroutine);
  expect(stopped.run?.brokenSubroutineIndexes).toEqual([]);
  expect(stopped.run?.ignoredSubroutineIndexes).toContain(0);
  expect(getLegalActions(stopped, "runner").some((a) => a.type === "continue_run")).toBe(true);
  const traced = traceThroughToSelectedBaseLink(f.copied, f.link);
  expect(traced.trace?.runnerLink).toBe(visibleOptions(f.copied).find((o) => o.sourceDefinitionId === bakdoor)?.baseLink);
  expect(traced.trace?.runnerLink).toBe(traceThroughToSelectedBaseLink(normal.copied, normal.link).trace!.runnerLink! - 2);
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(traced, side).publicEvents.some((ev) =>
      ev.publicPayload.runnerLink === traced.trace!.runnerLink &&
      ev.publicPayload.traceBaseLinkSourceDefinitionId === bakdoor,
    )).toBe(true);
  replay(f.copied, stopped);
  replay(f.copied, traced);
});

it("blocks only the Trace on mixed effective ICE and lets the other subroutines be broken", () => {
  const f = robertoFixture(1, true), normal = robertoFixture(0, true);
  expect(breaks(normal.copied, normal.raptor).map((a) => a.payload?.subroutineIndex)).toEqual([0, 1, 2]);
  expect(breaks(f.copied, f.raptor).map((a) => a.payload?.subroutineIndex)).toEqual([0, 2]);
  const a = breaks(f.copied, f.raptor)[0]!;
  const used = apply(f.copied, "runner", (other) => a.actionId === other.actionId);
  expect(used.run?.brokenSubroutineIndexes).toEqual([0]);
  expect(getLegalActions(used, "runner").some((other) => other.source === f.interna && other.payload?.insideInformationSubroutineIndex === 1)).toBe(true);
  replay(f.copied, used);
});

it("handles per-copy start income, caps Base Link at zero, and charges one click and two credits to trash the exact copy", () => {
  const f = robertoIncomeAndTrashFixture();
  expect(visibleOptions(f.corp).find((o) => o.sourceDefinitionId === bakdoor)?.baseLink).toBe(0);
  expect(f.removed.corp.credits).toBe(f.corp.corp.credits - 2);
  expect(f.removed.corp.clicks).toBe(f.corp.corp.clicks - 1);
  expect(f.removed.runner.heap).toContain(f.robertos[0]);
  expect(f.removed.runner.rig.resources).toContain(f.robertos[1]);
  expect(f.next.runner.credits).toBe(f.removed.runner.credits + 1);
  const bothOut = apply(f.removed, "corp", robertoTrash(f.robertos[1]!));
  expect(visibleOptions(bothOut).find((o) => o.sourceDefinitionId === bakdoor)?.baseLink).toBe(3);
  const twoIncome = nextRobertoRunnerTurn(f.corp);
  expect(twoIncome.runner.credits).toBe(f.corp.runner.credits + 2);
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(f.next, side).publicEvents.flatMap((ev) => ev.publicPayload.resolvedEffects ?? [])).toContainEqual(
      expect.objectContaining({ kind: "gain_credits", sourceDefinitionId: roberto, amount: 1 }),
    );
  replay(f.corp, f.next);
});
