import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { OptionsPanel } from "../features/settings/OptionsPanel";
import { OptionsDialog } from "../features/app-shell/OptionsDialog";
import { DEFAULT_CUE_POSITION } from "../features/actions/cue-position";
import { DEFAULT_AUDIO_MIX } from "../lib/audio-mix";
import { markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const optionsSource = readFileSync(
  new URL("../features/settings/OptionsPanel.tsx", import.meta.url),
  "utf8",
).replace(/\r\n?/g, "\n");
const panelBody = optionsSource.slice(
  optionsSource.indexOf("export function OptionsPanel"),
  optionsSource.indexOf("function BuildInfoSettings"),
);

// SSR exercises live components; router is inert, no real navigation or browser state.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));
const noop = () => {};
const props: ComponentProps<typeof OptionsPanel> = {
  simulationPacing: false,
  actionCueAutoDismissMs: 1000,
  actionCueDisplayMode: "window",
  actionCuesEnabled: true,
  automaticEffectCuesEnabled: true,
  autoCorpMandatoryDrawEnabled: true,
  autoDiscardEnabled: false,
  autoEndTurnEnabled: false,
  topbarStickyEnabled: true,
  cyberspaceBackgroundEnabled: true,
  resourceStripMode: "auto",
  actionPanelMode: "docked",
  handPlacement: "desktop",
  aiDecisionDebugOverlayEnabled: false,
  followActionCard: true,
  exposedCardHighlightEnabled: true,
  playableHandHighlightEnabled: true,
  audioEnabled: false,
  audioVolume: 0.5,
  audioMix: DEFAULT_AUDIO_MIX,
  muteInBackground: false,
  cardTooltipHoverDelayMs: 500,
  cardTooltipMode: "simple",
  cardTooltipLanguage: "en",
  cardTooltipScalePercent: 135,
  cardHandScalePercent: 100,
  cardArchiveScalePercent: 100,
  cardZoneScalePercent: 100,
  cardBoardScalePercent: 115,
  cardRigScalePercent: 115,
  cardSpecialZoneScalePercent: 100,
  cardDisplayMode: "text-card",
  cardLanguage: "en",
  cardImageSourcePreference: "netgrid",
  showSetBadges: true,
  chronicleDetailMode: "full",
  colorScheme: "black",
  cuePosition: DEFAULT_CUE_POSITION,
  aiPacingMode: "manual",
  onMuteInBackground: noop,
  onAudioMix: noop,
  onActionCueAutoDismissMs: noop,
  onActionCueDisplayMode: noop,
  onActionCuesEnabled: noop,
  onAutomaticEffectCuesEnabled: noop,
  onAutoCorpMandatoryDrawEnabled: noop,
  onAutoDiscardEnabled: noop,
  onAutoEndTurnEnabled: noop,
  onTopbarStickyEnabled: noop,
  onCyberspaceBackgroundEnabled: noop,
  onResourceStripMode: noop,
  onActionPanelMode: noop,
  onHandPlacement: noop,
  onAiDecisionDebugOverlayEnabled: noop,
  onFollowActionCard: noop,
  onExposedCardHighlightEnabled: noop,
  onPlayableHandHighlightEnabled: noop,
  onAudioEnabled: noop,
  onAudioVolume: noop,
  onCardTooltipHoverDelayMs: noop,
  onCardTooltipMode: noop,
  onCardTooltipLanguage: noop,
  onCardTooltipScalePercent: noop,
  onCardHandScalePercent: noop,
  onCardArchiveScalePercent: noop,
  onCardZoneScalePercent: noop,
  onCardBoardScalePercent: noop,
  onCardRigScalePercent: noop,
  onCardSpecialZoneScalePercent: noop,
  onCardDisplayMode: noop,
  onCardLanguage: noop,
  onCardImageSourcePreference: noop,
  onShowSetBadges: noop,
  onChronicleDetailMode: noop,
  onColorScheme: noop,
  onCuePosition: noop,
  onAiPacingMode: noop,
};
const elements = (
  nodes: DefaultTreeAdapterTypes.ChildNode[],
): DefaultTreeAdapterTypes.Element[] =>
  nodes.flatMap((node) =>
    "tagName" in node ? [node, ...elements(node.childNodes)] : [],
  );
const attr = (node: DefaultTreeAdapterTypes.Element, name: string) =>
  node.attrs.find((a) => a.name === name)?.value;

describe("options tabs", () => {
  it("provides five semantic tabs and one labelled tabpanel", () => {
    for (const locale of ["de", "en", "fr"] as const) {
      const messages = { de, en, fr }[locale];
      const html = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages,
          timeZone: "UTC",
          children: createElement(OptionsPanel, props),
        }),
      );
      const all = elements(parseFragment(html).childNodes);
      const tabs = all.filter((node) => attr(node, "role") === "tab");
      const panels = all.filter((node) => attr(node, "role") === "tabpanel");
      const visible = panels.filter(
        (node) => attr(node, "hidden") === undefined,
      );
      expect(visible).toHaveLength(1);
      const selected = tabs.filter(
        (node) => attr(node, "aria-selected") === "true",
      );
      expect(selected).toHaveLength(1);
      for (const key of [
        "flow",
        "display",
        "cards",
        "audio",
        "system",
      ] as const) {
        const tab = tabs.find((node) =>
          markupElementTexts(html, node.tagName, {
            name: "id",
            value: attr(node, "id")!,
          })[0]?.includes(messages.Settings.tabs[key]),
        )!;
        expect(tab).toBeDefined();
        const panel = panels.find(
          (node) => attr(node, "id") === attr(tab, "aria-controls"),
        )!;
        expect(panel).toBeDefined();
        expect(attr(panel, "aria-labelledby")).toBe(attr(tab, "id"));
        expect(attr(tab, "aria-selected") === "true").toBe(
          panel === visible[0],
        );
        expect(attr(tab, "tabindex")).toBe(panel === visible[0] ? "0" : "-1");
      }
      expect(
        markupElementTexts(html, selected[0]!.tagName, {
          name: "id",
          value: attr(selected[0]!, "id")!,
        })[0],
      ).toContain(messages.Settings.tabs.flow);
    }
  });

  it("supports arrow, Home and End keyboard navigation without moving focus away", () => {
    for (const key of [
      "ArrowRight",
      "ArrowDown",
      "ArrowLeft",
      "ArrowUp",
      "Home",
      "End",
    ])
      expect(panelBody).toContain(`event.key === "${key}"`);
    expect(panelBody).toContain("tabRefs.current[nextIndex]?.focus()");
    expect(panelBody).toContain("tabIndex={activeTab === tab.id ? 0 : -1}");
  });

  it("keeps the self-identifying language selector in both options headers", () => {
    for (const locale of ["de", "en", "fr"] as const) {
      const messages = { de, en, fr }[locale];
      for (const view of [
        createElement(OptionsPanel, props),
        createElement(OptionsDialog, {
          onDismiss: noop,
          children: createElement(OptionsPanel, { ...props, modal: true }),
        }),
      ]) {
        const html = renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            messages,
            timeZone: "UTC",
            children: view,
          }),
        );
        const controls = elements(parseFragment(html).childNodes).filter(
          (node) =>
            node.tagName === "select" &&
            attr(node, "aria-label") === messages.LocaleSettings.groupLabel,
        );
        expect(controls).toHaveLength(1);
        const options = elements(controls[0]!.childNodes).filter(
          (node) => node.tagName === "option",
        );
        for (const [value, name] of [
          ["de", "Deutsch"],
          ["en", "English"],
          ["fr", "Français"],
        ] as const) {
          const option = options.find((node) => attr(node, "value") === value)!;
          expect(option).toBeDefined();
          expect(
            markupElementTexts(html, "option", { name: "value", value }),
          ).toContain(name);
          expect(attr(option, "selected") !== undefined).toBe(value === locale);
        }
      }
    }
  });
});
