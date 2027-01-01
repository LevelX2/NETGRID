import { markupAttributes } from "../test-utils/markup";
import { readStylesheet } from "../test-utils/read-stylesheet";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import deMessages from "../messages/de.json";
import { DamageImpactOverlay } from "../features/actions/DamageImpactOverlay";
import { damagePresentation, type DamageImpactCue } from "./action-cues";
import { interactionPresentationBlocksAi } from "./access-presentation";

const cue: DamageImpactCue = {
  historyRevision: 1,
  cueId: "hit",
  eventId: 1,
  damageType: "meat",
  amount: 2,
  viewerSide: "runner",
  flatline: false,
  runnerGripBefore: 3,
  runnerGripAfter: 1,
  sourceLabel: "Testquelle",
};
function render(current: DamageImpactCue | null, queued = 0) {
  return renderToStaticMarkup(
    createElement(IntlProvider, {
      locale: "de",
      messages: deMessages,
      timeZone: "UTC",
      children: createElement(DamageImpactOverlay, {
        cue: current,
        queued,
        onDismiss: () => {},
      }),
    }),
  );
}
describe("DamageImpactOverlay", () => {
  const cssSource = () =>
    readStylesheet(new URL("./globals.css", import.meta.url));
  it("shows the amount, hand transition, source and confirmation for the current hit", () => {
    const html = render(cue, 1);
    expect(html).toContain("2 Meat Damage");
    expect(html).toContain("Testquelle");
    expect(html).toContain("1 weitere Damage-Meldung");
    expect(markupAttributes(html, "button", "aria-label")).toContain("Damage-Fenster bestätigen");
    expect(html).toContain("Weiter");
    expect(html).toContain("3 → 1 Karte auf der Hand");
    expect(html.indexOf('data-testid="damage-impact-meter"')).toBeGreaterThan(
      html.indexOf("3 → 1 Karte auf der Hand"),
    );
  });
  it("distinguishes prevention, permanent damage and flatline", () => {
    const prevented = render({ ...cue, amount: 0, runnerGripAfter: 3 });
    expect(prevented).toContain("Meat Damage verhindert");
    expect(prevented).not.toContain('data-testid="damage-impact-meter"');
    const core = render({
      ...cue,
      damageType: "core",
      coreDamageAfter: 2,
      runnerMaxHandSizeAfter: 3,
    });
    expect(core).toContain("Core Damage gesamt: 2");
    expect(core).toContain("Handlimit: 3");
    const fatal = render({ ...cue, flatline: true, runnerGripAfter: 0 });
    expect(fatal).toContain("Flatline");
    expect(fatal).toContain("3 → 0 Karten auf der Hand");
  });
  it("omits card details on flatline and outside the Runner view", () => {
    const losses = { ...cue, lostCards: [213, 304] };
    expect(render({ ...losses, flatline: true })).not.toContain("damageLostCards");
    expect(render({ ...losses, viewerSide: "corp" })).not.toContain("damageLostCards");
  });
  it("presents damage once and blocks AI until the hit is acknowledged", () => {
    const presentation = damagePresentation(cue, cue);
    expect(render(presentation.standaloneDamageImpact)).toBe("");
    expect(presentation.accessDamageImpact).toMatchObject({ cueId: cue.cueId, eventId: cue.eventId, amount: 2, damageType: "meat", runnerGripBefore: 3, runnerGripAfter: 1 });
    expect(
      interactionPresentationBlocksAi({
        damageOpen: Boolean(presentation.accessDamageImpact),
        accessOutcomeOpen: false,
      }),
    ).toBe(true);
    for (const identity of [
      undefined,
      { ...cue, eventId: 2 },
      { ...cue, historyRevision: 0 },
    ]) {
      const separate = damagePresentation(cue, identity);
      expect(separate.accessDamageImpact).toBeNull();
      expect(render(separate.standaloneDamageImpact)).toContain(
        "2 Meat Damage",
      );
    }
  });
  it("uses the defined success token for visible remaining grip segments", () => {
    const css = cssSource();

    expect(css).toMatch(
      /\.damageImpactSegment\.remaining\s*\{[^}]*var\(--ok\)/,
    );
    expect(css).toMatch(
      /\.damageImpactOverlay\.is-prevented\s*\{[^}]*var\(--ok\)/,
    );
    expect(css).not.toMatch(
      /\.damageImpactSegment\.remaining\s*\{[^}]*var\(--success\)/,
    );
  });
});
