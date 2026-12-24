import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const publicGamesSource = readFileSync(
  new URL("../features/games/PublicGamesPanel.tsx", import.meta.url),
  "utf8",
);
const recentGamesSource = readFileSync(
  new URL("../features/recent/RecentGamesPanel.tsx", import.meta.url),
  "utf8",
);

function linkName(source: string): string {
  const match = /import\s+(\w+)\s+from\s+["']next\/link["']/.exec(source);
  if (!match?.[1]) throw Error("Next Link import missing");
  return match[1];
}

describe("replay return navigation", () => {
  it("keeps replay transitions inside the Next.js router", () => {
    // The target binding, not the CSS class or order of JSX props, is relevant.
    const publicLink = linkName(publicGamesSource);
    expect(publicGamesSource).toMatch(
      new RegExp(`<${publicLink}\\b[^>]*\\bhref=\\{target\\}`),
    );
    expect(publicGamesSource).not.toMatch(/<a\b[^>]*\bhref=\{target\}/);
    const recentLink = linkName(recentGamesSource);
    const replayTarget = "\\bhref=\\{\`/replays\\?matchId=\\$\\{";
    expect(recentGamesSource).toMatch(
      new RegExp(`<${recentLink}\\b[^>]*${replayTarget}`),
    );
    expect(recentGamesSource).not.toMatch(
      new RegExp(`<a\\b[^>]*${replayTarget}`),
    );
    expect(pageSource).toMatch(
      /import\s*\{[^}]*\buseRouter\b[^}]*\}\s*from\s*["']next\/navigation["']/,
    );
    expect(pageSource).toMatch(/router\.push\(\s*`\/replays\?matchId=\$\{/);
  });
});
