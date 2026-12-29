import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  base,
  encounter,
  resolveRelay,
  approachTarget,
  apply,
  offer,
} from "../../../tests/maintenance-window/prestage-relay/fixture";
import { prepareNextInnerIceRezDiscount } from "../../../packages/engine/src/mechanics/next-approach-rez-discount";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionCostChips, boardCardActionLabel } from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders positions, native/numbered rez prices and actual discount outcomes in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[1249]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const install = base();
    putCorpIceOnServer(install.state, "hq", 89);
    const native = getPlayerView(install.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter(
        (a) =>
          a.type === "install_card" &&
          a.source === install.source &&
          a.payload?.serverId === "hq",
      );
      expect(actions).toHaveLength(2);
      const menu = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardActionsPopover
            actions={actions}
            anchorRef={createRef<HTMLButtonElement>()}
            disabled={false}
            actionLabelForAction={(a, part) =>
              boardCardActionLabel(view, a, presentations, locale, part)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      expect(markupAttributes(menu, "button", "aria-label")).toEqual([
        { de: "Vor HQ", en: "Protect HQ", fr: "Devant QG" }[locale],
      ]);
      for (const action of actions) {
        expect(
          boardCardActionLabel(view, action, presentations, locale),
        ).not.toContain(source);
        expect(
          boardCardActionLabel(
            view,
            action,
            presentations,
            locale,
            "icePosition",
          ),
        ).toBe(`Position ${Number(action.payload!.iceInstallIndex) + 1}`);
      }
    }
    for (const amount of [0, 2, 9]) {
      const f = encounter();
      let state;
      if (amount === 2) state = resolveRelay(f.state);
      else {
        prepareNextInnerIceRezDiscount(f.state, f.source, amount);
        state = resolveRelay(f.state, [0, 1]);
      }
      const prepared = state;
      state = approachTarget(state, f.target!);
      for (const view of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const action = view.legalActions.find(
          (a) => a.type === "rez_ice" && a.payload?.cardId === f.target,
        )!;
        expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(Math.max(0, 6 - amount));
        const menu = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CardActionsPopover
              actions={[action]}
              anchorRef={createRef<HTMLButtonElement>()}
              disabled={false}
              actionLabelForAction={(a) =>
                boardCardActionLabel(view, a, presentations, locale)
              }
              onAction={() => {}}
            />
          </IntlProvider>,
        );
        expect(menu).toContain(
          boardCardActionLabel(view, action, presentations, locale),
        );
        if (amount < 6) {
          expect(accessibleCreditText(menu)).toContain(actionCostChips(action, locale).find((chip) => chip.kind === "credit")!.label);
        } else expect(actionCostChips(action, locale).some((chip) => chip.kind === "credit")).toBe(false);
      }
      const rezzed = apply(
        state,
        offer(state, "corp", "rez_ice", (a) => a.source === f.target),
      );
      expect(state.corp.credits - rezzed.corp.credits).toBe(Math.max(0, 6 - amount));
      expect(rezzed.cardInstances[f.target!]!.rezzed).toBe(true);
      const declined = apply(state, offer(state, "corp", "decline_rez"));
      expect(declined.corp.credits).toBe(state.corp.credits);
      expect(declined.cardInstances[f.target!]!.rezzed).toBe(false);
      const ended = resolveRelay(f.state, []);
      const noTarget = resolveRelay(encounter(false).state, []);
      const outcomes: Array<
        readonly [
          typeof state,
          (
            | "prepared"
            | "consumed"
            | "approach_ended"
            | "run_ended"
            | "no_target"
          ),
        ]
      > = [
        [prepared, "prepared"],
        [rezzed, "consumed"],
        [declined, "approach_ended"],
        [ended, "run_ended"],
        [noTarget, "no_target"],
      ];
      if (amount === 2) {
        let delayed = structuredClone(state);
        const pool = addRezzedCorpRootForTest(
          delayed,
          657,
          "r20",
          "prestage-web-pool",
        );
        delayed.cardInstances[pool]!.counters = { bit: 5 };
        delayed.corp.credits = 2;
        delayed = apply(
          delayed,
          offer(delayed, "corp", "rez_ice", (a) => a.source === f.target),
        );
        expect(
          delayed.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
        ).toBeUndefined();
        delayed = apply(delayed, offer(delayed, "corp", "resolve_choice"), {
          choiceId: delayed.pendingChoice!.choiceId,
          selectedOptionIds: [`ice_rez_credit:${pool}`],
          selectedOptionAmounts: [2],
        });
        outcomes.push([delayed, "consumed"]);
      }
      for (const [result, status] of outcomes) {
        if (amount !== 2 && status === "prepared") continue; // parameter capture above is a controlled primitive invocation
        for (const side of ["corp", "runner"] as const) {
          const event = getPlayerView(result, side).publicEvents.at(-1)!;
          const change =
            event.publicPayload.nextApproachRezDiscountChanges?.find(
              (c) => c.status === status,
            );
          expect(change, status).toBeDefined();
          expect(change!.sourceDefinitionId).toBe(1249);
          expect(change!.serverId).toBe("hq");
          if (status === "consumed") expect(change!.applied).toBe(Math.min(6, amount));
          if (status === "prepared") expect(change!.targetDefinitionId).toBeUndefined();
          const title = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          }).title;
          expect(title).toContain(source);
          expect(title).toContain(locale === "fr" ? "QG" : "HQ");
          if (status === "consumed")
            expect(title).toContain(String(Math.min(6, amount)));
          if (status === "prepared")
            expect(title).not.toContain(presentations[89]!.title);
          for (const detailMode of ["simple", "full"] as const) {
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
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            expect(html).toContain(source);
            expect(html).not.toContain("nextApproachRez_");
          }
        }
      }
    }
  },
);
