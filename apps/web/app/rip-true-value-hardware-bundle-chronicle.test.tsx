import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  hardwareBundleFixture,
  mram,
  trueValueHardwareBundle,
} from "../../../tests/cards/true-value-hardware-bundle/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Einmalrabatt"],
  ["en", en, "one-time discount"],
  ["fr", fr, "remise unique"],
] as const)(
  "shows real public hardware payment and source from both sides in %s",
  (locale, messages, discount) => {
    const f = hardwareBundleFixture([mram, mram], 0);
    const state = apply(f.state, "runner", (a) => a.source === f.prep);
    const choice = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(state.pendingChoice?.presentationKey).toBe(
      "runner_hardware_install_bundle",
    );
    expect(
      actionPresentationText(locale, "choiceHardwareInstallBundleDiscount"),
    ).toContain(discount);
    expect(
      actionPresentationText(locale, "choicePromptHardwareInstallBundle"),
    ).not.toMatch(/program/i);
    const resolved = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "bundle-chronicle",
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [state.pendingChoice!.options[0]!.id],
      },
    });
    if (!resolved.ok) throw Error(resolved.error.message);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(resolved.state, side).publicEvents.slice(-2);
      expect(
        events.map((e) => e.publicPayload.hardwareInstallBundleStatus),
      ).toEqual(["offered", "installed"]);
      expect(JSON.stringify(events)).not.toContain(f.targets[1]);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(plain).toContain(cards[trueValueHardwareBundle]!.title);
      expect(plain).toContain(cards[mram]!.title);
      expect(plain).toContain(discount);
      expect(plain).toMatch(/\b0\b/u);
      expect(plain).toContain("4");
    }
  },
);
