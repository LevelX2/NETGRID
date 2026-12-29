import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import de from "../../messages/de.json";
import { it, expect } from "vitest";
import { markupElementTexts, markupAttributes, markupText } from "../../test-utils/markup";
import { GameScreen } from "./GameScreen";
import { PlayerWindowControls } from "../actions/ActionControls";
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
        opponentPanel="opponent-panel"
        playerPanel="player-panel"
        scoredActions="agenda-actions"
        matchClock="match-clock"
        pacing="pacing-controls"
        runWindow="run-controls"
        actions="desktop-actions"
        specialZones="special-zones"
        railRef={null}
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
    "matchRail",
  ])
    expect(html).toContain(item);
  expect(html).not.toContain("phone-bar");
  expect(render({ rightRailCollapsed: true })).not.toContain("matchRail");
  expect(render({ inlineRun: false })).not.toContain("run-controls");
});
it("groups the inline run and actions in the dock without a tools row", () => {
  const html = render({ playerBars: true });
  expect(markupElementTexts(html, "div", {name: "class", value: "panel actionDock"})).toEqual([
    "run-controlsdesktop-actions",
  ]);
  expect(html).not.toContain("turnActionTools");
});
it.each(["docked", "floating"] as const)(
  "shows only the next mode as an icon in the player bar in %s mode",
  (mode) => {
    const controls = (phoneBoard: boolean) => (
      <PlayerWindowControls
        phoneBoard={phoneBoard}
        mode={mode}
        onMode={() => {}}
      />
    );
    const label = de.Actions.controls[mode === "floating" ? "dock" : "float"];
    const html = render({ desktopHand: controls(false) });
    expect(html).not.toContain("priorityHoldToggle");
    const buttonLabels = markupAttributes(html, "button", "aria-label");
    expect(buttonLabels.filter(value => value === label)).toHaveLength(1);
    const opposite = de.Actions.controls[mode === "floating" ? "float" : "dock"];
    expect(buttonLabels).not.toContain(opposite);
    expect(markupText(html)).not.toContain(label);
    const phoneLabels = markupAttributes(render({ phoneBoard: true, phoneBar: controls(true) }), "button", "aria-label");
    expect(phoneLabels).not.toContain(label);
    expect(phoneLabels).not.toContain(opposite);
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
    "matchRail",
    "actionDock",
  ])
    expect(html).not.toContain(item);
  for (const item of [
    "agenda-actions",
    "phone-bar",
    "playing-field",
    "special-zones",
  ])
    expect(markupText(html).split(item)).toHaveLength(2);
});
