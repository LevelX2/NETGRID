import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  linc,
  lincCorpFixture,
} from "../../../tests/cards/linc-patchman/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows real Linc prevention, the exhausted budget and the residual damage in %s",
  (locale, messages) => {
    const f = lincCorpFixture();
    const after = apply(
      f.corp,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.earth,
    );
    expect(after.runner.grip).toHaveLength(f.corp.runner.grip.length - 1);
    const exhausted = apply(
      after,
      "corp",
      (a) =>
        a.type === "activated_card_ability" &&
        (a.source === f.solo || a.payload?.cardId === f.solo),
    );
    expect(exhausted.runner.grip).toHaveLength(after.runner.grip.length - 1);
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const publicView = getPlayerView(after, side);
      expect(publicView.publicEvents.at(-1)?.publicPayload).toMatchObject({
        automaticDamagePrevention: [linc, "meat", 3, 0, 1].join(":"),
        damageAmount: 1,
      });
      const subsequent = getPlayerView(exhausted, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(subsequent?.automaticDamagePrevention).toBeUndefined();
      expect(subsequent?.damageAmount).toBe(1);
      const html = accessibleCreditText(
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={publicView.publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      );
      expect(html).toContain(
        t("details.automaticDamagePrevention", {
          source: cards[linc]!.title,
          damage: t("damageType.meat"),
          prevented: 3,
          allowance: 0,
          residual: 1,
        }).replace(/\.$/u, ""),
      );
    }
  },
);
