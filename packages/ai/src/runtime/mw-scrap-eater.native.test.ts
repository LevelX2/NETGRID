import { expect, it } from "vitest";
import { selectedByLiveCorp } from "../test-fixtures/mw-live-corp-choice.test-support";
import { getPlayerView } from "@netgrid/engine";
import {
  apply,
  applyChoices,
  encounterIce,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { scrapEaterFixture } from "../../../engine/src/test-fixtures/mw-scrap-eater-fixture";
import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { selectedCorpArchivesIceHost } from "./corp-archives-ice-host-choice";

it("loads exact Archives offers, then pays a genuinely hosted card to trash the visible breaker", () => {
  const f = scrapEaterFixture();
  let state = encounterIce(f.state, "rd", 1319);
  function choose() {
    const playerView = getPlayerView(state, "corp");
    const legalActions = playerView.legalActions;
    return selectedCorpArchivesIceHost(
      {
        matchId: state.matchId,
        eventTail: [], difficulty: "hard", variationKey: state.seed,
        actionNumber: state.stateVersion, profileId: "maintenance-window-native",
        decisionId: `scrap-eater:${state.stateVersion}`,
        side: "corp",
        playerView,
        legalActions,
      },
      legalActions.find((a) => a.type === "resolve_choice")!,
    );
  }
  expect(selectedByLiveCorp(state)).toEqual(choose());
  expect(choose()).toHaveLength(f.iceIds.length);
  state = applyChoices(state, "corp", choose());
  state = apply(state, "runner", (a) => a.type === "continue_run");
  const selected = choose();
  expect(selectedByLiveCorp(state)).toEqual(selected);
  expect(selected).toHaveLength(1);
  const target = publicInstallationOf(state, f.programId);
  const paid = f.iceIds.find((id) =>
    state.cardInstances[id]?.hostedOn === f.hostId &&
    selected[0] === `burn_${id}_${target}`,
  );
  expect(paid).toBeDefined();
  expect(getPlayerView(state, "corp").opponent.rig?.find((c) => c.instanceId === target)?.definitionId).toBe(226);
  state = applyChoices(state, "corp", selected);
  expect(state.runner.heap).toContain(f.programId);
  expect(state.specialZones?.removedFromGame).toContain(paid);
});
