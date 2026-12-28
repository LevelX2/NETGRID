import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  toRunnerTurn,
  v181CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixtureInstalled } from "../../../../tests/cards/interface-upgrade/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };
const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
const catalog = listPublicCardViews();

function support(id: number, price: number) {
  const before = toRunnerTurn(
    v181CardReleaseGame("chronicle-payment-" + id + "-" + price),
  );
  const bank = fixtureInstalled(before, "bank-private", id, "resource");
  Object.assign(before.cardInstances[bank]!, { faceup: false, rezzed: false });
  addRezzedCorpRootForTest(before, 544, "hq", "run_tax");
  before.runner.credits = price;
  const opened = apply(
    before,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const paid = apply(
    opened,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === bank &&
      (a.costs[0]?.credits ?? 0) === price,
  );
  const started = apply(
    paid,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  return { before, opened, paid, started, bank };
}

it.each([
  [191, 1, 4],
  [201, 7, 11],
  [210, 3, 6],
  [210, 0, 2],
] as const)(
  "reports the payment and payout from %i (%i for %i) separately from the run cost",
  (id, price, gain) => {
    const { before, opened, paid, started, bank } = support(id, price);
    expect(opened.runner.credits).toBe(price);
    expect(paid.runner.credits).toBe(gain);
    expect(paid.runner.heap).toContain(bank);
    expect(started.runner.credits).toBe(gain - 1);
    const replay = replayEvents(
      before,
      started.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(started));
    for (const side of ["runner", "corp", "observer"] as const) {
      const eventsFor = (state: typeof paid) =>
        side === "observer"
          ? state.eventLog
              .slice(-3)
              .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
          : getPlayerView(state, side).publicEvents.slice(-3);
      const event = eventsFor(paid).at(-1)!;
      expect(eventsFor(replay.state)).toEqual(eventsFor(started));
      const ids = publicChronicleCardDefinitionIds(event);
      expect(ids).toContain(id);
      expect(
        publicChronicleCardDefinitionIds(eventsFor(opened).at(-1)!),
      ).not.toContain(id);
      expect(event.publicPayload).toMatchObject({
        sourceTrashed: true,
        sourceDefinitionId: id,
        trashedCardDefinitionId: id,
        cardDefinitionId: id,
        gainedCredits: gain,
        paymentSupport: { paidCredits: price, gainEffectId: 0 },
        resolvedEffects:
          side === "observer"
            ? []
            : [
                {
                  effectId: 0,
                  kind: "gain_credits",
                  amount: gain,
                  sourceDefinitionId: id,
                  side: "runner",
                  visibility: "hidden_info_barrier",
                },
              ],
      });
      // Only the owner receives the private installed-card binding.
      expect(JSON.stringify(paid.eventLog.at(-1)!.publicPayload)).not.toContain(
        bank,
      );
      if (side !== "runner") expect(JSON.stringify(event)).not.toContain(bank);
      else expect(event.publicPayload.sourceCardInstanceId).toBe(bank);
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = Object.fromEntries(
          catalog
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const context = { cardPresentationsById: cards };
        const item = formatChronicleEvent(event, side, {
          ...context,
          translate,
        });
        const expected = normalize(
          translate(price ? "event.paidSupport" : "event.freeSupport", {
            subject: "R",
            card: cards[id]!.title,
            price,
            gain,
          }).slice(1),
        ).replace(/^:\s*/u, "");
        expect(normalize(item.title)).toContain(expected);
        if (locale === "fr") {
          const subject = side === "runner" ? "Vous" : "Le Runner";
          const source = cards[id]!.title;
          const fee = price === 1 ? "1 crédit payé" : price + " crédits payés";
          expect(normalize(item.title)).toBe(
            subject +
              ": " +
              (price
                ? fee + ", carte " + source + " détruite"
                : "carte " + source + " détruite sans frais") +
              " et " +
              gain +
              " crédits reçus.",
          );
        }
        expect(
          withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate),
        ).toEqual([]);
        if (locale === "de")
          expect(formatChronicleEvent(event, side, context).title).toBe(
            item.title,
          );
        if (side === "corp") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(paid, side),
            events: [event],
            translate,
            contextByEventId: { [event.eventId]: context },
          })[0]!;
          expect(cue.title).toBe(item.title);
          expect(cue.creditChanges).toEqual([
            { side: "runner", before: price, after: gain },
          ]);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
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
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const shown = normalize(accessibleCreditText(html));
          expect(shown.split(expected), shown).toHaveLength(2);
          expect(shown.replace(expected, "")).not.toMatch(
            /\d+ (?:credit|crédit)s?\b|entsorgt|getrasht|trashed|détruit|Chiba|Swiss|Liberated/iu,
          );
          expect(shown).not.toContain("bank-private");
        }
      }
    }
  },
);

it("claims just the paid gain and rejects missing, ambiguous or mismatched receipts", () => {
  const { paid } = support(191, 1);
  const event = getPlayerView(paid, "corp").publicEvents.at(-1)!;
  const p = event.publicPayload;
  const [gain] = p.resolvedEffects!;
  const other = gain!;
  const { paymentSupport: receipt, ...withoutReceipt } = p;
  expect(receipt?.paidCredits).toBe(1);
  for (const paymentSupport of [
    undefined,
    { gainEffectId: 0, paidCredits: -1 },
    { gainEffectId: 3, paidCredits: 1 },
  ]) {
    expect(() =>
      formatChronicleEvent(
        {
          ...event,
          publicPayload: paymentSupport
            ? { ...p, paymentSupport }
            : withoutReceipt,
        },
        "corp",
      ),
    ).toThrow("chronicle_payment_support_receipt_invalid");
  }
  for (const resolvedEffects of [
    [],
    [{ ...gain!, sourceDefinitionId: 210 }],
    [{ ...gain!, amount: 3 }],
    [{ ...gain!, side: "corp" as const }],
    [gain!, { ...gain! }],
    [gain!, { ...other, kind: "draw_cards" as const }],
  ]) {
    expect(() =>
      formatChronicleEvent(
        { ...event, publicPayload: { ...p, resolvedEffects } },
        "corp",
      ),
    ).toThrow("chronicle_payment_support_receipt_invalid");
  }
  // Controlled second result with the same source, nature and amount.
  const second = { ...other, effectId: 8 };
  const both = {
    ...event,
    publicPayload: { ...p, resolvedEffects: [second, gain!] },
  };
  const items = withChroniclePresentationForTest(both, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, undefined);
  expect(items).toHaveLength(1);
  expect(items[0]!.visibility).toBe("redacted");
});
