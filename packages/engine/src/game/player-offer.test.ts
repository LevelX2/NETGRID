import { describe, expect, it, vi } from "vitest";
import type { MatchActionSubmission } from "@netgrid/shared";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGame,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import * as legalActions from "./legal-actions";

describe("numeric match action offers", () => {
  it("numbers the authoritative side's ordered actions deterministically", () => {
    const state = createGameAfterSetup({ seed: "match-offer-order" });
    const view = getPlayerView(state, "corp");
    const offer = buildMatchPlayerOffer(view);

    expect(offer.legalActions.map((action) => action.actionId)).toEqual(
      view.legalActions.map((_, index) => index + 1),
    );
    expect(buildMatchPlayerOffer(getPlayerView(state, "corp"))).toEqual(offer);
    expect(
      buildMatchPlayerOffer(getPlayerView(state, "runner")).legalActions,
    ).toEqual([]);
  });

  it("binds numeric choice and option IDs to their authoritative values", () => {
    const state = createGame({ seed: "match-offer-choice" });
    const view = getPlayerView(state, "runner");
    const offer = buildMatchPlayerOffer(view);
    const choice = offer.pendingChoice!;
    const action = offer.legalActions.find(
      (action) => action.type === "resolve_choice",
    )!;
    const keep = choice.options.find(
      (option) => option.presentation === "keep",
    )!;
    const input: MatchActionSubmission = {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownMatchVersion: 1,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "keep-opening-hand",
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [keep.id],
      },
    };
    expect(choice.choiceId).toBe(state.stateVersion + 1);
    expect(choice.options.map((option) => option.id)).toEqual([1, 2]);
    expect(action.choiceRequirements?.[0]?.optionIds).toEqual([1, 2]);
    expect(action.payload?.choiceId).toBe(choice.choiceId);
    const before = hashState(state);
    const actionGeneration = vi.spyOn(legalActions, "getLegalActions");
    const result = (() => {
      try {
        const accepted = applyMatchActionOffer(state, input);
        expect(actionGeneration).toHaveBeenCalledExactlyOnceWith(
          state,
          "runner",
        );
        return accepted;
      } finally {
        actionGeneration.mockRestore();
      }
    })();
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.runner.grip).toEqual(state.runner.grip);
    expect(result.state.runner.stack).toEqual(state.runner.stack);
    expect(result.state.setup?.resolved.runner).toBe("keep");
    expect(result.state.pendingChoice?.side).toBe("corp");
    expect(result.event.visibilityClass).toBe("hidden_info_barrier");
    expect(replayEvents(state, [result.event])).toMatchObject({
      ok: true,
      state: { setup: { resolved: { runner: "keep" } } },
    });

    const mulligan = choice.options.find(
      (option) => option.presentation === "mulligan",
    )!;
    const redraw = applyMatchActionOffer(state, {
      ...input,
      idempotencyKey: "redraw-opening-hand",
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [mulligan.id],
      },
    });
    expect(redraw.ok).toBe(true);
    if (!redraw.ok) throw new Error(redraw.error.message);
    expect(redraw.state.runner.grip).toHaveLength(state.runner.grip.length);
    expect(redraw.state.runner.grip).not.toEqual(state.runner.grip);
    expect(redraw.state.setup?.resolved.runner).toBe("mulligan");
    expect(redraw.state.setup?.mulligansTaken.runner).toBe(1);

    // Advance to a fresh legal offer. Reusing the Runner's completed choice
    // must not resolve the Corp's choice even with the current state version.
    const corpOffer = buildMatchPlayerOffer(
      getPlayerView(result.state, "corp"),
    );
    const corpChoice = corpOffer.pendingChoice!;
    const corpAction = corpOffer.legalActions.find(
      (x) => x.type === "resolve_choice",
    )!;
    const corpKeep = corpChoice.options.find(
      (option) => option.presentation === "keep",
    )!;
    const corpInput: MatchActionSubmission = {
      ...input,
      side: "corp",
      actionId: corpAction.actionId,
      clientKnownStateVersion: result.state.stateVersion,
      idempotencyKey: "keep-corp-opening-hand",
      selectedChoices: {
        choiceId: corpChoice.choiceId,
        selectedOptionIds: [corpKeep.id],
      },
    };
    expect(corpChoice.choiceId).not.toBe(choice.choiceId);
    expect(
      applyMatchActionOffer(result.state, {
        ...corpInput,
        selectedChoices: {
          ...corpInput.selectedChoices!,
          choiceId: choice.choiceId,
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
    expect(applyMatchActionOffer(result.state, corpInput)).toMatchObject({
      ok: true,
      state: { setup: { resolved: { runner: "keep", corp: "keep" } } },
    });
    expect(
      applyMatchActionOffer(state, { ...input, actionId: 99 }),
    ).toMatchObject({
      ok: false,
      error: { code: "ERR_UNKNOWN_ACTION" },
    });
    expect(
      applyMatchActionOffer(state, {
        ...input,
        selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [99] },
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
    expect(
      applyMatchActionOffer(state, {
        ...input,
        selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [] },
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
    expect(
      applyMatchActionOffer(state, {
        ...input,
        clientKnownStateVersion: state.stateVersion + 1,
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
    expect(
      applyMatchActionOffer(state, { ...input, side: "corp" }),
    ).toMatchObject({
      ok: false,
      error: { code: "ERR_UNKNOWN_ACTION" },
    });
    expect(hashState(state)).toBe(before);
  });
});
