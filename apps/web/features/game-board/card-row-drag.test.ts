import type { LegalAction, VisibleCard } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";
import { actionTargetDetail } from "../../app/action-board/targets";
import { describe, expect, it } from "vitest";
import { displayedRig, orderedCards } from "../../lib/card-order";
import { runnerRigCardInstanceMarker } from "../../app/action-board-ui";
import { insertionIndex, moveCard } from "./card-row-drag";

describe("card rows", () => {
  it("uses the grab offset in overlapping hands and follows wrapped slots", () => {
    const rects = [
      [0, 0],
      [36, 0],
      [72, 0],
      [0, 150],
    ].map(([left, top]) => ({
      left: left!,
      top: top!,
      width: 100,
      height: 140,
    }));
    const start = { clientX: 4, clientY: 10 };
    expect(insertionIndex(rects, { clientX: 12, clientY: 10 }, 0, start)).toBe(
      0,
    );
    expect(insertionIndex(rects, { clientX: 45, clientY: 10 }, 0, start)).toBe(
      1,
    );
    expect(insertionIndex(rects, { clientX: 85, clientY: 10 }, 0, start)).toBe(
      2,
    );
    expect(insertionIndex(rects, { clientX: 4, clientY: 160 }, 0, start)).toBe(
      3,
    );
    const ids = ["a", "b", "c", "d"];
    expect(moveCard(ids, 1, 3)).toEqual(["a", "c", "d", "b"]);
    expect(moveCard(ids, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(ids).toEqual(["a", "b", "c", "d"]);
  });

  it("aims a wide host at its immediate neighbour by the grabbed card", () => {
    const card = { left: 0, top: 0, width: 100, height: 140 };
    const rects = [
      { ...card, width: 360 },
      { ...card, left: 370 },
      { ...card, left: 480 },
    ];
    const start = { clientX: 16, clientY: 40 };
    const drop = { clientX: 386, clientY: 40 };
    expect(insertionIndex(rects, drop, 0, start, card)).toBe(1);
  });

  it("preserves native copy markers and moves masked resources without reidentifying them", () => {
    const first: VisibleCard = {
      instanceId: "a",
      known: true,
      title: "Chip",
      type: "hardware",
    };
    const second = { ...first, instanceId: "b" };
    const hidden: VisibleCard = {
      instanceId: "s0",
      known: false,
      type: "resource",
      concealed: true,
      hiddenRunnerResource: true,
    };
    const child: VisibleCard = {
      instanceId: "c",
      known: true,
      type: "program",
      hostedOn: "a",
    };
    const rig = [child, first, second, hidden, { ...hidden, instanceId: "s1" }];
    const order = { revision: 1, positions: [1, 0] };
    const display = displayedRig(rig, { hardware: order, resource: order });
    expect(display.map((c) => c.instanceId)).toEqual([
      "c",
      "b",
      "a",
      "s1",
      "s0",
    ]);
    expect(display[0]).toBe(child);
    expect(display[4]).toBe(hidden);
    const view = {
      side: "corp",
      opponent: { rig },
      cardOrders: { resource: order },
    } as PlayerView;
    const expose: LegalAction = {
      actionId: "corp.expose",
      side: "corp",
      type: "activated_card_ability",
      source: "corp-source",
      label: "Expose",
      timingPoint: "corp_action.main",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 1,
      payload: {
        cardImplementationEffectKind: "expose_concealed_runner_resource",
        hiddenResourceSlotId: "s0",
      },
    };
    expect(actionTargetDetail(view, expose, undefined, "de", "")).toBe(
      "Verdeckte Ressource #2",
    );
    expect(actionTargetDetail(view, expose, undefined, "en", "")).toBe(
      "Hidden resource #2",
    );
    expect(actionTargetDetail(view, expose, undefined, "fr", "")).toBe(
      "Ressource cachée n°2",
    );
    expect(runnerRigCardInstanceMarker(rig, display[1]!.instanceId)).toBe("#2");
    expect(runnerRigCardInstanceMarker(rig, display[2]!.instanceId)).toBe("#1");
    for (const positions of [[1], [1, 1], [1, 2]]) {
      expect(() =>
        orderedCards([first, second], { ...order, positions }),
      ).toThrow("invalid_board_card_positions");
    }
  });
});
