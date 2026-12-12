import {
  boardOverlayVisibility,
  matchOverlayPresentation,
} from "./match-overlay-presentation";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createAppBuildInfo } from "../lib/app-build-info";
import { serverRuntimeModeFromHealth } from "../lib/server-runtime-mode";

describe("web client release status", () => {
  it("shows product version V1.0 with the current clean build number", () => {
    const pageSource = readFileSync(
      new URL("./page.tsx", import.meta.url),
      "utf8",
    );
    const buildInfo = createAppBuildInfo({
      buildNumber: "5527",
      commit: "8265b038d",
      sourceDate: "2026-07-17T07:41:53+02:00",
      dirty: "false",
    });

    expect(pageSource).toContain(
      "const APP_STATUS_LABEL = NETGRID_APP_STATUS_LABEL;",
    );
    expect(pageSource).toContain(
      "<AppRuntimeStatus statusLabel={APP_STATUS_LABEL} />",
    );
    expect(buildInfo.statusLabel).toBe("V1.0 · Build 5527");
    expect(buildInfo.sourceDate).toBe("17.07.2026, 07:41 Uhr");
    expect(buildInfo.sourceDateIso).toBe("2026-07-17T07:41:53+02:00");
    expect(buildInfo.sourceStatus).toBe("Beim Webstart sauber");
  });

  it("keeps the build number stable and reports local changes separately", () => {
    const buildInfo = createAppBuildInfo({
      buildNumber: "5527",
      commit: "8265b038d",
      sourceDate: "2026-07-17T07:41:53+02:00",
      dirty: "true",
    });

    expect(buildInfo.statusLabel).toBe("V1.0 · Build 5527");
    expect(buildInfo.sourceStatus).toBe(
      "Beim Webstart waren Änderungen nicht committet",
    );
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
    expect(boardOverlayVisibility(active)).toEqual({
      showFloatingActionPanel: true,
      showRunWindow: true,
    });
    expect(boardOverlayVisibility({ ...active, matchEnded: true })).toEqual({
      showFloatingActionPanel: false,
      showRunWindow: false,
    });
    expect(
      boardOverlayVisibility({ ...active, phoneBoard: true, inlineRun: true }),
    ).toEqual({ showFloatingActionPanel: false, showRunWindow: false });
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
