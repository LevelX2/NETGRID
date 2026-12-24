import {
  boardOverlayVisibility,
  matchOverlayPresentation,
} from "./match-overlay-presentation";

import { describe, expect, it } from "vitest";
import { createAppBuildInfo } from "../lib/app-build-info";
import { serverRuntimeModeFromHealth } from "../lib/server-runtime-mode";

describe("web client release status", () => {
  it("shows product version V1.0 with the current clean build number", () => {
    const buildInfo = createAppBuildInfo({
      buildNumber: "5527",
      commit: "8265b038d",
      sourceDate: "2026-07-17T07:41:53+02:00",
      dirty: "false",
    });

    expect(buildInfo.productVersion).toBe("1.0");
    expect(buildInfo.buildNumber).toBe("5527");
    expect(buildInfo.statusLabel).toMatch(/V1\.0\b/);
    expect(buildInfo.statusLabel).toMatch(/\b5527\b/);
    expect(buildInfo.sourceDate).toContain("17.07.2026");
    expect(buildInfo.sourceDate).toContain("07:41");
    expect(buildInfo.sourceDateIso).toBe("2026-07-17T07:41:53+02:00");
    expect(buildInfo.dirty).toBe(false);
    expect(buildInfo.sourceStatus).toMatch(/sauber/i);
  });

  it("keeps the build number stable and reports local changes separately", () => {
    const buildInfo = createAppBuildInfo({
      buildNumber: "5527",
      commit: "8265b038d",
      sourceDate: "2026-07-17T07:41:53+02:00",
      dirty: "true",
    });

    expect(buildInfo.productVersion).toBe("1.0");
    expect(buildInfo.buildNumber).toBe("5527");
    expect(buildInfo.statusLabel).toMatch(/V1\.0\b/);
    expect(buildInfo.statusLabel).toMatch(/\b5527\b/);
    expect(buildInfo.dirty).toBe(true);
    expect(buildInfo.sourceStatus).toMatch(/nicht committet/i);
  });

  it("reads only supported server runtime modes from health", () => {
    expect(serverRuntimeModeFromHealth({ runtime: { mode: "watch" } })).toBe(
      "watch",
    );
    expect(serverRuntimeModeFromHealth({ runtime: { mode: "normal" } })).toBe(
      "normal",
    );
    expect(
      serverRuntimeModeFromHealth({ runtime: { mode: "dev" } }),
    ).toBeUndefined();
  });

  it("closes live controls and presents the result when a match ends", () => {
    const active = {
      activeMatchIsGame: true,
      matchEnded: false,
      hasView: true,
      phoneBoard: false,
      floating: true,
      runActive: true,
      inlineRun: false,
      pendingChoice: true,
      floatingPanelNeededDuringRun: true,
    };
    expect(boardOverlayVisibility(active)).toMatchObject({
      showFloatingActionPanel: true,
      showRunWindow: true,
    });
    expect(boardOverlayVisibility({ ...active, matchEnded: true })).toMatchObject({
      showFloatingActionPanel: false,
      showRunWindow: false,
    });
    expect(
      boardOverlayVisibility({ ...active, phoneBoard: true, inlineRun: true }),
    ).toMatchObject({ showFloatingActionPanel: false, showRunWindow: false });
    expect(
      boardOverlayVisibility({
        ...active,
        phoneBoard: true,
        inlineRun: true,
        pendingChoice: false,
      }).showRunWindow,
    ).toBe(true);
    expect(
      matchOverlayPresentation({
        accessRevealAvailable: true,
        accessRevealDismissed: false,
        accessRevealKind: "access",
        accessOutcomeKind: null,
        matchEnded: true,
        damagePresentationPending: false,
        resultAvailable: true,
        resultDismissed: false,
        runnerWonByAgendaPoints: false,
        terminalAccessFlatline: false,
      }),
    ).toMatchObject({ showAccessReveal: false, showResultModal: true });
  });
});
