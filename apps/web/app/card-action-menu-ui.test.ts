import { describe, expect, it } from "vitest";
import {
  cardActionMenuVerticalPosition,
  cardActionTooltipPosition,
  isCardActionSurfaceTarget,
} from "./card-action-menu-ui";

describe("card action menu UI helpers", () => {
  it("recognizes targets inside the card action surface", () => {
    const target = {
      closest: (selector: string) =>
        selector === "[data-card-action-surface='true']" ? {} : null,
    } as unknown as EventTarget;

    expect(isCardActionSurfaceTarget(target)).toBe(true);
  });

  it("rejects outside and non-element targets", () => {
    const target = { closest: () => null } as unknown as EventTarget;

    expect(isCardActionSurfaceTarget(target)).toBe(false);
    expect(isCardActionSurfaceTarget(new EventTarget())).toBe(false);
    expect(isCardActionSurfaceTarget(null)).toBe(false);
  });

  it("uses the lower card edge when the rendered menu fits exactly below", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 320, bottom: 450 },
      0,
      500,
      38,
      38,
    );
    expect(position).toEqual({ above: false, top: 454, maxHeight: 38 });
  });

  it("places the menu's bottom edge immediately above a card near the viewport bottom", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 570, bottom: 690 },
      200,
      500,
      74,
      34,
    );
    expect(position.above).toBe(true);
    const visibleHeight = Math.min(74, position.maxHeight);
    expect(visibleHeight).toBe(74);
    expect(position.top + visibleHeight).toBe(566);
  });

  it("places a desktop hand menu above its trigger even when it fits below", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 560, bottom: 578 },
      0,
      800,
      38,
      38,
      38,
      true,
    );
    expect(position).toEqual({ above: true, top: 518, maxHeight: 38 });
  });

  it("falls below when the desktop preference cannot fit one row above", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 32, bottom: 72 },
      0,
      400,
      38,
      38,
      38,
      true,
    );
    expect(position).toEqual({ above: false, top: 76, maxHeight: 38 });
  });

  it("uses room below a card in a zoomed, offset visual viewport", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 580, bottom: 710 },
      480,
      400,
      96,
      44,
    );
    expect(position).toEqual({ above: false, top: 714, maxHeight: 158 });
  });

  it("keeps a long menu against the card and limits it to the roomier side", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 320, bottom: 440 },
      0,
      600,
      720,
      44,
    );
    expect(position).toEqual({ above: true, top: 8, maxHeight: 308 });
  });

  it("caps a long menu to its measured visible rows instead of filling the viewport", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 200, bottom: 320 },
      0,
      1100,
      1600,
      44,
      387,
    );
    expect(position).toEqual({ above: false, top: 324, maxHeight: 387 });
    expect(position.top + position.maxHeight).toBeLessThan(1100 - 8);
  });

  it("still respects a short viewport when the visible-row cap is taller than the available side", () => {
    const position = cardActionMenuVerticalPosition(
      { top: 320, bottom: 440 },
      0,
      600,
      1600,
      44,
      387,
    );
    expect(position).toEqual({ above: true, top: 8, maxHeight: 308 });
  });

  it("keeps a tooltip below a top-row action and inside an offset visual viewport", () => {
    expect(
      cardActionTooltipPosition(
        { left: 30, right: 260, top: 108, bottom: 152 },
        { width: 280, height: 100 },
        { left: 20, top: 100, width: 300, height: 400 },
      ),
    ).toEqual({ left: 28, top: 160 });
  });

  it("keeps a bottom-row tooltip above the action and inside the right viewport edge", () => {
    expect(
      cardActionTooltipPosition(
        { left: 260, right: 490, top: 540, bottom: 584 },
        { width: 280, height: 100 },
        { left: 0, top: 0, width: 500, height: 600 },
      ),
    ).toEqual({ left: 212, top: 432 });
  });
});
