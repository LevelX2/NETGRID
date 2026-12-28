import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  install,
  swap,
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../tests/maintenance-window/kestrel-m-2/fixture";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  runAwareActionButtonLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const plain = (html: string) =>
  accessibleCreditText(html);

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered exchange menus and the actual complete/pending/continued results in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const f = fixture();
    const native = getPlayerView(f.state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.source);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(labels.length).toBeGreaterThan(0);
      expect(new Set(labels).size).toBe(actions.length);
      expect(
        actions.map((a) =>
          runAwareActionButtonLabel(view, a, presentations, locale),
        ),
      ).toEqual(labels);
      expect(labels.every((label) => !label.includes("Kestrel M-2"))).toBe(
        true,
      );
      const chosen = actions.find(
        (a) =>
          a.payload?.targetCardId === f.returned &&
          a.payload?.secondTargetCardId === f.target,
      )!;
      expect(
        boardCardActionLabel(view, chosen, presentations, locale),
      ).toContain(presentations[266]!.title);
      expect(
        boardCardActionLabel(view, chosen, presentations, locale),
      ).toContain(presentations[226]!.title);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, presentations, locale)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      for (const label of labels) expect(plain(html)).toContain(label);
    }

    expect(f.state.runner.rig.programs).toContain(f.returned);
    expect(f.state.runner.grip).toContain(f.target);
    const complete = swap(f.state, f.source, f.returned, f.target);
    expect(complete.runner.grip).toContain(f.returned);
    expect(complete.runner.rig.programs).not.toContain(f.returned);
    expect(complete.runner.rig.programs).toContain(f.target);
    expect(complete.runner.grip).not.toContain(f.target);
    expect(complete.pendingRunnerProgramSwap).toBeUndefined();
    const bank = moveRunnerCardCopyToGrip(f.state, 210);
    f.state = install(f.state, bank);
    f.state.runner.credits = 0;
    f.state.runner.clicks = 1;
    const pending = swap(
      f.state,
      f.source,
      f.returned,
      f.target,
      (a) => a.payload?.runnerProgramTrashBeforeInstall !== true,
    );
    expect(pending.runner.grip).toContain(f.returned);
    expect(pending.runner.grip).toContain(f.target);
    expect(pending.runner.rig.programs).not.toContain(f.target);
    expect(pending.pendingRunnerProgramSwap?.programCardId).toBe(f.target);
    expect(pending.pendingRunnerProgramSwap?.returnedProgramId).toBe(f.returned);
    expect(pending.pendingRunnerProgramSwap?.sourceCardId).toBe(f.source);
    let continued = apply(
      pending,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === bank,
    );
    expect(continued.runner.rig.programs).not.toContain(f.target);
    expect(continued.pendingRunnerProgramSwap?.programCardId).toBe(f.target);
    continued = apply(
      continued,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.payload?.runnerCostPenaltySupportContinuation === true,
    );
    expect(continued.runner.grip).toContain(f.returned);
    expect(continued.runner.rig.programs).toContain(f.target);
    expect(continued.runner.grip).not.toContain(f.target);
    expect(continued.pendingRunnerProgramSwap).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      for (const [state, status] of [
        [complete, "exchanged"],
        [pending, "installation_pending"],
        [continued, "installed"],
      ] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(event.publicPayload.programSwapStatus).toBe(status);
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain("Kestrel M-2");
        if (status !== "installed")
          expect(item.title).toContain(presentations[226]!.title);
        if (status === "installation_pending") {
          expect(item.title).not.toContain(presentations[266]!.title);
          expect(JSON.stringify(event.publicPayload)).not.toContain(f.target);
        } else {
          expect(item.title).toContain(presentations[266]!.title);
          expect(event.publicPayload.installedProgramDefinitionId).toBe(266);
          expect(event.publicPayload.programSwapInstallCredits).toBe(1);
          expect(item.title).toContain("1");
        }
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(plain(html)).toContain(item.title);
      }
    }
  },
);
