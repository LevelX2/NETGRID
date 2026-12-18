import { expect, it } from "vitest";
import { selectedByLiveCorp } from "../test-fixtures/mw-live-corp-choice.test-support";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { jormungandFixture } from "../../../engine/src/test-fixtures/mw-jormungand-fixture";
import { selectedCorpStartIceConvoy } from "./corp-start-ice-convoy-choice";

it("leaves the rezzed ICE in place unless a distinct fort has a strategic priority advantage", () => {
  const { state } = jormungandFixture();
  const view = getPlayerView(state, "corp");
  const legalActions = getLegalActions(state, "corp");
  const action = legalActions.find((a) => a.type === "resolve_choice")!;
  const input = {
    matchId: state.matchId,
    eventTail: [], difficulty: "hard" as const, seed: state.seed,
    actionNumber: state.stateVersion, profileId: "maintenance-window-native",
    decisionId: `jormungand:${state.stateVersion}`,
    side: "corp" as const,
    playerView: view,
    legalActions,
  };
  const chosen = selectedCorpStartIceConvoy(input, action);
  expect(selectedByLiveCorp(state)).toEqual([chosen]);
  expect(view.pendingChoice?.options.some((o) => o.id === chosen)).toBe(true);
  expect(chosen === "decline" || chosen.startsWith("convoy_hq_")).toBe(true);
  expect(() => selectedCorpStartIceConvoy(input, { ...action })).toThrow();
});
