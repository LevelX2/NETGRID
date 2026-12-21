import { expect, it } from "vitest";
import { position } from "./fortdruck.test-support";

it.each([19, 56])(
  "searches once for an agenda while a funded remote has no visible breaker (D%i)",
  (i) => {
    const { input, choose } = position(i);
    const action = input.legalActions.find((a) =>
      i === 19
        ? a.type === "draw_card"
        : a.type === "play_operation" && a.payload?.drawCardsAmount === 2,
    )!;
    expect(action).toBeDefined();
    expect(input.playerView.own.gripOrHq.some((c) => c.type === "agenda")).toBe(
      false,
    );
    expect(choose("corp.hand_and_agenda_management").action.actionId).toBe(
      action.actionId,
    );
  },
);
