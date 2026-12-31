import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { toPublicEvent } from "../../game/view/public-event-view";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  canUseBox,
  chooseBoxProgram,
  mysteryBoxRevealPosition,
} from "../../test-fixtures/mystery-box";
import type { GameState } from "@netgrid/shared";

const actionKey = "p3_38_look_top_stack_show_to_corp_then_install_matching";
const observerEvents = (state: GameState) => state.eventLog.map(toPublicEvent);

it.each([true, false])(
  "records actual open, review and %s installable result",
  (hasInstallable) => {
    const f = mysteryBoxRevealPosition("none", 12, hasInstallable);
    const reveal = f.state;
    const top = f.runStarted.runner.stack.slice(0, 5);
    const definitions = top.map(
      (id) => f.initial.cardInstances[id]!.definitionId,
    );
    const programs = definitions.filter(
      (id) => CARD_DEFINITIONS_BY_ID[id]!.type === "program",
    );
    expect(top).toHaveLength(5);
    expect(programs.length > 0).toBe(hasInstallable);
    expect(reveal.runner.stack).toEqual(f.runStarted.runner.stack);
    expect(reveal.pendingChoice).toMatchObject({
      side: "corp",
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
    });
    expect(
      reveal
        .pendingChoice!.options.filter((o) => o.selectable !== false)
        .map((o) => o.id),
    ).toEqual(["done"]);
    expect(
      getPlayerView(reveal, "corp")
        .pendingChoice?.options.filter((o) => o.selectable !== false)
        .map((o) => o.id),
    ).toEqual(["done"]);
    expect(getPlayerView(reveal, "runner").pendingChoice).toBeUndefined();
    expect(reveal.runner.credits).toBe(f.runStarted.runner.credits);
    expect(reveal.runner.clicks).toBe(f.runStarted.runner.clicks);
    const reviewed = applyChoice(reveal, "corp", "done");
    let end = reviewed;
    if (hasInstallable) {
      expect(reviewed.pendingChoice).toMatchObject({
        side: "runner",
        minSelections: 1,
        maxSelections: 1,
        visibility: "public",
      });
      expect(reviewed.runner.stack).toEqual(reveal.runner.stack);
      const selection = reviewed.pendingChoice!.options.find(
        (o) => o.value === f.target,
      )!;
      expect(selection).toBeDefined();
      expect(
        getPlayerView(reviewed, "runner").pendingChoice?.options.length,
      ).toBe(reviewed.pendingChoice!.options.length);
      expect(getPlayerView(reviewed, "corp").pendingChoice).toBeUndefined();
      end = chooseBoxProgram(reviewed, f.target);
      expect(end.runner.rig.programs).toContain(f.target);
      expect(end.runner.heap).toContain(f.box);
      expect(
        end.runner.rig.programs.filter((id) => id === f.target),
      ).toHaveLength(1);
      expect(end.runner.stack.slice().sort()).toEqual(
        reveal.runner.stack.filter((id) => id !== f.target).sort(),
      );
    } else {
      expect(reviewed.runner.rig.programs).toEqual(reveal.runner.rig.programs);
      expect(reviewed.runner.heap).toEqual(reveal.runner.heap);
      expect(reviewed.runner.stack.slice().sort()).toEqual(
        reveal.runner.stack.slice().sort(),
      );
    }
    expect(end.pendingChoice).toBeUndefined();
    expect(end.pendingRevealedStackProgramInstall).toBeUndefined();
    expect(canUseBox(end, f.box)).toBe(false);
    expect(end.runner.credits).toBe(reveal.runner.credits);
    expect(end.runner.clicks).toBe(reveal.runner.clicks);
    expect(validateGameState(end).ok).toBe(true);
    const played = end.eventLog.slice(f.start);
    const replay = replayEvents(f.initial, played);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    // Observer event facts use the actual native public projection (the server
    // removes private effects from these public facts); no observer choice or
    // browser behavior is asserted by this Engine test.
    for (const side of ["runner", "corp", "observer"] as const) {
      const visible = (s: GameState) =>
        (side === "observer"
          ? observerEvents(s)
          : getPlayerView(s, side).publicEvents
        ).filter((e) => e.stateVersionAfter > f.runStarted.stateVersion);
      const opening = visible(reveal).at(-1)!;
      expect(opening.publicPayload).toMatchObject({
        actor: "runner",
        actionType: "activated_card_ability",
        hiddenZoneAction: actionKey,
        sourceDefinitionId: 255,
        revealCount: 5,
        revealedCardDefinitionIds: definitions.join(","),
        revealedProgramCount: programs.length,
        shufflePerformed: false,
      });
      const review = visible(reviewed).at(-1)!;
      expect(review.publicPayload).toMatchObject({
        actor: "corp",
        actionType: "resolve_choice",
        hiddenZoneAction: actionKey,
      });
      const terminal = visible(end).at(-1)!;
      expect(terminal.publicPayload).toMatchObject({
        actor: hasInstallable ? "runner" : "corp",
        actionType: "resolve_choice",
        hiddenZoneAction: actionKey,
        installedProgramCount: hasInstallable ? 1 : 0,
        selfTrashed: hasInstallable,
        shufflePerformed: true,
      });
      if (hasInstallable) {
        expect(terminal.publicPayload).toMatchObject({
          installed: true,
          installedProgramDefinitionId: 223,
        });
        expect(terminal.publicPayload.resolvedEffects).toContainEqual(
          expect.objectContaining({
            kind: "add_hosted_credits",
            visibility: "public",
            sourceDefinitionId: 223,
            amount: 3,
          }),
        );
      } else
        expect(terminal.publicPayload).toMatchObject({ programFound: false });
      expect(
        visible(end).filter((e) => e.publicPayload.shufflePerformed === true),
      ).toEqual([terminal]);
      expect(visible(replay.state)).toEqual(visible(end));
      if (side !== "runner")
        for (const id of top)
          expect(JSON.stringify(visible(end))).not.toContain(id);
    }
    expect(
      getLegalActions(end, "corp").some((a) => a.type === "resolve_choice"),
    ).toBe(false);
  },
);
