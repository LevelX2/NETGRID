import { describe, expect, it } from "vitest";
import type { PublicMatchEntry } from "../../lib/client-api";
import {
  gamebookDownloadTarget,
  publicMatchActionLabel,
  publicGamebookTarget,
  publicMatchParticipantLabel,
  publicMatchTarget,
} from "./public-match-navigation";

function entry(status: PublicMatchEntry["status"]): PublicMatchEntry {
  return {
    matchId: "match mit leerzeichen",
    status,
    replayAccess: "download",
    matchMode: "human_vs_human",
    matchFormat: "single_game",
    cardPool: "originalset",
    createdAt: "2026-07-20T10:00:00.000Z",
    updatedAt: "2026-07-20T10:01:00.000Z",
    participantNames: { runner: "Ada", corp: "Grace" },
  };
}

describe("public match navigation", () => {
  it("maps every public match status to the intended action", () => {
    expect(publicMatchActionLabel("open")).toBe("Beitreten");
    expect(publicMatchActionLabel("active")).toBe("Zuschauen");
    expect(publicMatchActionLabel("finished")).toBe("Replay ansehen");
  });

  it("routes active and finished matches without creating a route for open joins", () => {
    expect(publicMatchTarget(entry("open"))).toBeUndefined();
    expect(publicMatchTarget(entry("active"))).toBe(
      "/spectate?matchId=match%20mit%20leerzeichen",
    );
    expect(publicMatchTarget(entry("finished"))).toBe(
      "/replays?matchId=match%20mit%20leerzeichen",
    );
  });

  it("offers no live view when the host excludes spectators", () => {
    expect(
      publicMatchTarget({ ...entry("active"), spectatorsAllowed: false }),
    ).toBeUndefined();
  });

  it("requires explicit access for viewing and exporting independently", () => {
    const finished = entry("finished");
    delete finished.replayAccess;
    expect(publicMatchTarget(finished)).toBeUndefined();
    expect(publicGamebookTarget(finished, "de")).toBeUndefined();
    expect(
      publicMatchTarget({ ...finished, replayAccess: "private" }),
    ).toBeUndefined();
    const view = { ...finished, replayAccess: "view" as const };
    expect(publicMatchTarget(view)).toContain("/replays?");
    expect(publicGamebookTarget(view, "de")).toBeUndefined();
  });

  it("offers the gamebook only for finished public matches", () => {
    expect(publicGamebookTarget(entry("open"), "fr")).toBeUndefined();
    expect(publicGamebookTarget(entry("active"), "fr")).toBeUndefined();
    expect(publicGamebookTarget(entry("finished"), "fr")).toBe(
      "http://127.0.0.1:8787/api/replays/match%20mit%20leerzeichen/gamebook?locale=fr",
    );
  });

  it.each(["de", "en", "fr"] as const)(
    "creates a URL-safe gamebook download target for %s",
    (locale) => {
      expect(gamebookDownloadTarget("Spiel mit Leerzeichen", locale)).toBe(
        `http://127.0.0.1:8787/api/replays/Spiel%20mit%20Leerzeichen/gamebook?locale=${locale}`,
      );
    },
  );

  it("shows both known participants", () => {
    expect(publicMatchParticipantLabel(entry("active"))).toBe("Ada vs Grace");
  });
});
