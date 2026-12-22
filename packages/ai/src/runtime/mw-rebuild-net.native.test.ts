import { buildNeutralActionSemanticCandidate } from "../action-semantic-candidate";
import { iceRedistributionOperationSignal } from "../corp/defense/ice-redistribution-operation";
import { addInstalledIceCounters } from "../../../engine/src/ability-engine/installed-ice-counters";
import { expect, it } from "vitest";
import { selectedByLiveCorp } from "../test-fixtures/mw-live-corp-choice.test-support";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import {
  apply,
  applyChoices,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../../engine/src/test-fixtures/mw-rebuild-net-fixture";
import { selectedCorpIceRedistribution } from "./corp-ice-redistribution-choice";

it("binds two real repairs, each legal placement, and the optional discounted rez", () => {
  const f = rebuildNetFixture();
  let state = apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  function choose() {
    const legalActions = getLegalActions(state, "corp");
    return selectedCorpIceRedistribution(
      {
        matchId: state.matchId,
        eventTail: [], difficulty: "hard", variationKey: state.seed,
        actionNumber: state.stateVersion, profileId: "maintenance-window-native",
        decisionId: `rebuild:${state.stateVersion}`,
        side: "corp",
        playerView: getPlayerView(state, "corp"),
        legalActions,
      },
      legalActions.find((a) => a.type === "resolve_choice")!,
    );
  }
  expect(selectedByLiveCorp(state)).toEqual(choose());
  expect(choose()).toHaveLength(2);
  state = applyChoices(state, "corp", choose());
  for (let i = 0; i < 2; i++) {
    expect(choose()[0]).toMatch(/^place_/);
    expect(selectedByLiveCorp(state)).toEqual(choose());
    state = applyChoices(state, "corp", choose());
  }
  expect(choose()[0]).toMatch(/^rez_/);
  expect(selectedByLiveCorp(state)).toEqual(choose());
  state = applyChoices(state, "corp", choose());
  expect(state.cardInstances[f.mobius]!.rezzed).toBe(true);
});

it("advertises the expensive operation to Defense only when existing wear makes it worthwhile", () => {
  const f = rebuildNetFixture();
  const assess = () => {
    const legalActions = getLegalActions(f.state, "corp");
    const action = legalActions.find(
      (a) => a.type === "play_operation" && a.source === f.source,
    )!;
    return iceRedistributionOperationSignal(
      {
        matchId: f.state.matchId,
        eventTail: [], difficulty: "hard", variationKey: f.state.seed,
        actionNumber: f.state.stateVersion, profileId: "maintenance-window-native",
        decisionId: `rebuild-read:${f.state.stateVersion}`,
        side: "corp",
        playerView: getPlayerView(f.state, "corp"),
        legalActions,
      },
      {
        ...buildNeutralActionSemanticCandidate(action),
        sourceDefinitionId: 1320,
        sourceCardInstanceId: f.source,
      },
    );
  };
  expect(assess()).toBeUndefined();
  addInstalledIceCounters(f.state, f.tribunal, "strain", 2);
  expect(assess()).toMatchObject({
    kind: "generic",
    phase: "prepare_access_protection",
    targetIceInstanceId: f.tribunal,
  });
});
