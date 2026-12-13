import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import de from "../../messages/de.json";
import { it, expect } from "vitest";
import { GameScreen } from "./GameScreen";
function render(props: Partial<ComponentProps<typeof GameScreen>>) {
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <GameScreen
        chronicleWidth="wide"
        rightRailCollapsed={false}
        statusPanelsRef={null}
        phoneBoard={false}
        playerBars={false}
        inlineRun
        onFloatPanel={() => {}}
        opponentPanel="opponent-panel"
        playerPanel="player-panel"
        scoredActions="agenda-actions"
        matchClock="match-clock"
        pacing="pacing-controls"
        runWindow="run-controls"
        actions="desktop-actions"
        specialZones="special-zones"
        logContent="game-log"
        phoneBar="phone-bar"
        desktopHand="desktop-hand"
        {...props}
      >
        playing-field
      </GameScreen>
    </IntlProvider>,
  );
}
it("keeps actions, run controls and the log available in desktop mode", () => {
  const html = render({});
  for (const item of [
    "opponent-panel",
    "player-panel",
    "match-clock",
    "run-controls",
    "desktop-actions",
    "playing-field",
    "game-log",
  ])
    expect(html).toContain(item);
  expect(html).not.toContain("phone-bar");
  expect(render({ rightRailCollapsed: true })).not.toContain("game-log");
  expect(render({ inlineRun: false })).not.toContain("run-controls");
});
it.each([true, false])(
  "keeps one undock control through runs and choices (player bars: %s)",
  (playerBars) => {
    for (const props of [
      { runWindow: null },
      { actions: null },
      { actions: "choice", runWindow: null },
    ]) {
      const html = render({ playerBars, ...props });
      expect(html.match(/actionPanelFloatToggle/g)).toHaveLength(1);
      expect(html).toContain(de.Actions.controls.float);
    }
    expect(render({ playerBars, onFloatPanel: undefined })).not.toContain(
      "actionPanelFloatToggle",
    );
  },
);
it("uses the phone bar without duplicating decisions or the log", () => {
  const html = render({
    phoneBoard: true,
    playerBars: true,
    desktopHand: null,
  });
  for (const item of [
    "opponent-panel",
    "player-panel",
    "match-clock",
    "run-controls",
    "desktop-actions",
    "game-log",
    "actionPanelFloatToggle",
  ])
    expect(html).not.toContain(item);
  for (const item of [
    "agenda-actions",
    "phone-bar",
    "playing-field",
    "special-zones",
  ])
    expect(html).toContain(item);
});
