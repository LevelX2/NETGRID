import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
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
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows real public hardware payment and source from both sides in %s",
  (locale, messages) => {
    const f = hardwareBundleFixture([mram, mram], 0);
    const state = apply(f.state, "runner", (a) => a.source === f.prep);
    const choice = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(state.pendingChoice?.presentationKey).toBe(
      "runner_hardware_install_bundle",
    );
    const selected = state.pendingChoice!.options.find(
      (o) =>
        o.value === f.targets[0] &&
        o.runnerInstallAction?.payload?.hardwareBundleUseDiscount,
    )!;
    expect(selected.runnerInstallAction?.costs[0]?.credits).toBe(0);
    expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
    const resolved = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "bundle-chronicle",
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [selected.id],
      },
    });
    if (!resolved.ok) throw Error(resolved.error.message);
    expect(resolved.state.runner.credits).toBe(state.runner.credits);
    expect(resolved.state.runner.clicks).toBe(state.runner.clicks);
    expect(resolved.state.runner.rig.hardware).toContain(f.targets[0]);
    expect(resolved.state.runner.grip).toContain(f.targets[1]);
    expect(
      resolved.state.pendingChoice?.options.some(
        (o) => o.value === f.targets[1],
      ),
    ).not.toBe(true);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const source = cards[trueValueHardwareBundle]!.title;
    const target = cards[mram]!.title;
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(resolved.state, side).publicEvents.slice(-2);
      expect(
        events.map((e) => e.publicPayload.hardwareInstallBundleStatus),
      ).toEqual(["offered", "installed"]);
      expect(events[1]?.publicPayload).toMatchObject({
        hardwareInstallBundleSourceDefinitionId: trueValueHardwareBundle,
        hardwareInstallBundleTargetDefinitionId: mram,
        hardwareInstallBundleCredits: 0,
        hardwareInstallBundleDiscountUsed: true,
        hardwareInstallBundleRemaining: 4,
      });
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
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const plain = normalize(accessibleCreditText(html));
      expect(plain).toContain(
        normalize(
          details("hardwareInstallBundleDiscounted", {
            source,
            target,
            credits: 0,
            remaining: 4,
          }),
        ),
      );
    }
  },
);
