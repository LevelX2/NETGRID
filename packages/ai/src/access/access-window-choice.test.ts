import { describe, expect, it } from "vitest";
import {
  accessWindowIntendedAction,
  accessWindowProjectionTarget,
  projectAccessWindowChoice,
} from "./access-window-choice";

describe("access window choice", () => {
  it("maps access window actions to access intents", () => {
    expect(accessWindowIntendedAction("steal_agenda")).toBe("steal");
    expect(accessWindowIntendedAction("trash_accessed_card")).toBe("trash");
    expect(accessWindowIntendedAction("decline_trash")).toBe("decline");
    expect(accessWindowIntendedAction("draw_card")).toBe("access_only");
  });

  it("maps index target types to access projection targets", () => {
    expect(accessWindowProjectionTarget("agenda")).toBe("agenda");
    expect(accessWindowProjectionTarget("asset_node")).toBe("asset");
    expect(accessWindowProjectionTarget("upgrade")).toBe("upgrade");
    expect(accessWindowProjectionTarget("ambiguous")).toBe("unknown");
  });

  it("projects access window trash choices", () => {
    const projection = projectAccessWindowChoice({
      actionType: "trash_accessed_card",
      serverId: "r1",
      knownRootDefinitionId: 534,
      targetType: "asset_node",
      trashCost: 4,
      generalTrashCost: 2,
      dedicatedTrashCredits: 2,
      reserveWouldBreak: false,
      finitePoolValueRemaining: 6,
    });

    expect(projection).toMatchObject({
      source: "access_window",
      serverId: "r1",
      knownRootDefinitionId: 534,
      target: "asset",
      intendedAccessAction: "trash",
      projections: [
        "asset_trash",
        "finite_pool_value_remaining",
        "trash_cost_waiver",
      ],
    });
  });

  it("keeps steal and decline projections invariant-safe", () => {
    expect(
      projectAccessWindowChoice({
        actionType: "steal_agenda",
        serverId: "r1",
        knownRootDefinitionId: 588,
        targetType: "unknown",
        trashCost: 4,
        stealCost: 5,
        generalTrashCost: 0,
        dedicatedTrashCredits: 4,
        reserveWouldBreak: false,
        finitePoolValueRemaining: 0,
      }),
    ).toMatchObject({
      knownRootDefinitionId: 588,
      target: "agenda",
      intendedAccessAction: "steal",
      projections: ["agenda_steal", "agenda_steal_cost"],
    });

    const decline = projectAccessWindowChoice({
        actionType: "decline_trash",
        serverId: "r1",
        targetType: "asset_node",
        trashCost: 4,
        generalTrashCost: 0,
        dedicatedTrashCredits: 4,
        reserveWouldBreak: true,
        finitePoolValueRemaining: 0,
    });
    expect(decline).not.toHaveProperty("knownRootDefinitionId");
    expect(decline).toMatchObject({
      target: "asset",
      intendedAccessAction: "decline",
      projections: ["decline_trash", "reserve_would_break"],
    });
  });
});
