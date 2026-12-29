import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("action panel help tooltip", () => {
  it("uses the explanatory NETGRID tooltip without a native title", () => {
    const source = readFileSync(
      new URL("../features/actions/ActionControls.tsx", import.meta.url),
      "utf8",
    );

    const floatButtonSource = source.slice(
      source.indexOf("function ActionPanelModeToggle"),
      source.indexOf("export function PriorityWindowHoldToggle"),
    );
    expect(floatButtonSource).toContain("onFocus=");
    expect(floatButtonSource).toContain("onBlur=");
    expect(floatButtonSource).toContain('event.key === "Escape"');
    expect(floatButtonSource).toContain('role="tooltip"');
    expect(floatButtonSource).toContain(
      't(floating ? "dockHelp" : "floatHelp")',
    );
    expect(floatButtonSource).toContain("aria-describedby");
    expect(floatButtonSource).not.toContain("title=");
  });

  it("uses overflow-aware tooltips for generic choice options", () => {
    const source = readFileSync(
      new URL("../features/actions/LegalActionsPanel.tsx", import.meta.url),
      "utf8",
    );

    const genericChoiceSource = source.slice(
      source.indexOf("genericChoice.options.map"),
      source.indexOf('if (view.phase === "setup")'),
    );
    expect(genericChoiceSource).toContain("<OverflowAwareActionButton");
    expect(genericChoiceSource).toContain(
      "const label = choiceOptionPresentationLabel(",
    );
    expect(genericChoiceSource).toContain(
      "displayLabel={numeric ? String(option.value) : label}",
    );
    expect(genericChoiceSource).toContain(
      "label={tooltip ? `${label}. ${tooltip}` : label}",
    );
    expect(genericChoiceSource).toContain("tooltipLabel: tooltip");
    expect(genericChoiceSource).toContain(
      'data-testid="generic-choice-button"',
    );
  });
});
