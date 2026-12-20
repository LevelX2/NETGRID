import { describe, expect, it } from "vitest";
import {
  accessibleCreditText,
  markupAttributes,
  markupElementTexts,
  markupText,
  spacedMarkupText,
} from "./markup";

describe("semantic static markup assertions", () => {
  it("reads nested text without treating literal angle brackets as markup", () => {
    const html =
      '<p title="A > B">F&amp;E <em>&lt;3</em><!-- keep adjacent -->: <strong>déjà vu</strong></p>';
    expect(markupText(html)).toBe("F&E <3: déjà vu");
    expect(spacedMarkupText("<span>HQ</span><span>R&amp;D</span>")).toBe(
      "HQ R&D",
    );
  });

  it("decodes each entity once, including repeated ampersands", () => {
    expect(
      markupText(
        "<p>A&amp;B &amp; C: &amp;amp; &#38; &#x27; &quot; &#233;</p>",
      ),
    ).toBe("A&B & C: &amp; & ' \" é");
  });

  it("keeps attributes separate from visible text", () => {
    const html =
      '<button role="menuitem" data-tooltip="F&amp;E > R&amp;D &amp;amp;"><strong>Au choix</strong></button>';
    expect(markupText(html)).toBe("Au choix");
    expect(markupAttributes(html, "button", "data-tooltip")).toEqual([
      "F&E > R&D &amp;",
    ]);
    expect(markupAttributes(html, "button", "aria-label")).toEqual([]);
    expect(markupElementTexts(html, "strong")).toEqual(["Au choix"]);
    expect(
      markupElementTexts(html, "button", { name: "role", value: "menuitem" }),
    ).toEqual(["Au choix"]);
  });

  it("uses a single accessible credit value even with nested decorative content", () => {
    const icon =
      '<span data-credit-amount="2" aria-label="2 crédits &amp; Réserve" role="img"><svg><g></g></svg></span>';
    const html =
      "<p>Gain : " + icon + '<span aria-hidden="true"><em>2</em></span>.</p>';
    expect(markupText(html)).toBe("Gain : 2.");
    expect(accessibleCreditText(html)).toBe("Gain : 2 crédits & Réserve.");
    expect(
      accessibleCreditText(
        '<span class="turnActionTooltip" aria-hidden="true">Action 1</span>',
      ),
    ).toBe("Action 1");
  });
});
