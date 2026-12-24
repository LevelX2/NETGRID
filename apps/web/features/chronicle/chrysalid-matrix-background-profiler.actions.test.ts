import { listPublicCardViews } from "@netgrid/cards/server";
import { expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
} from "../../../../packages/engine/src/index";
import {
  exposures,
  apply,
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
  expect(cards).toHaveLength(2);
  const title = listPublicCardViews().find(
    (card) => card.cardDefinitionId === s.cardInstances[f.a]!.definitionId,
  )!;
  for (const [i, card] of cards.entries()) {
    expect(card.known).toBe(false);
    expect(card.definitionId).toBeUndefined();
    for (const list of [
      actions,
      buildMatchPlayerOffer(view).legalActions.filter(
        (a) =>
          a.payload?.cardImplementationEffectKind ===
          "expose_concealed_runner_resource",
      ),
    ]) {
      const expected = list.find(
        (a) => a.payload?.hiddenResourceSlotId === card.instanceId,
      )!;
      const matched = opponentRunnerRigCardActions(card, list);
      expect(matched.map((a) => a.actionId)).toEqual([expected.actionId]);
      for (const [locale, prefix] of [
        ["de", "Verdeckte Ressource #"],
        ["en", "Hidden resource #"],
        ["fr", "Ressource cachée n°"],
      ] as const) {
        const detail = actionTargetDetail(
          view,
          expected,
          undefined,
          locale,
          "",
        );
        expect(detail).toBe(prefix + (i + 1));
        expect(detail).not.toContain(
          title.localizations?.[locale]?.title ?? title.title,
        );
      }
    }
    const selected = actions.find(
      (a) => a.payload?.hiddenResourceSlotId === card.instanceId,
    )!;
    const after = apply(s, selected);
    const receipt = getPlayerView(after, "corp").publicEvents.at(-1)!;
    expect(receipt.publicPayload).toMatchObject({
      hiddenResourceSlotId: card.instanceId,
      hiddenRunnerResourceRevealed: true,
    });
  }
});
