import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  exposures,
  profile,
  rez,
} from "../../../../tests/chrysalid-matrix/background-profiler/fixture";
import { opponentRunnerRigCardActions } from "../../app/action-board/action-context";
import { actionTargetDetail } from "../../app/action-board/targets";

it("binds each concealed rig card to its own localized action target without using a private title", () => {
  const f = profile();
  const s = rez(f.state, f.source);
  const view = getPlayerView(s, "corp");
  const actions = exposures(s, f.source);
  expect(actions).toHaveLength(2);
  const cards = view.opponent.rig!.filter(
    (c) => c.hiddenRunnerResource === true,
  );
  for (const [i, card] of cards.entries()) {
    const matched = opponentRunnerRigCardActions(card, actions);
    expect(matched.map((a) => a.actionId)).toEqual([actions[i]!.actionId]);
    expect(
      actionTargetDetail(view, actions[i]!, undefined, "en", ""),
    ).toContain(String(i + 1));
    expect(
      actionTargetDetail(view, actions[i]!, undefined, "en", ""),
    ).not.toContain("Bolt-Hole");
  }
});
