import {
  accessibleCreditText,
  spacedMarkupText,
} from "../../test-utils/markup";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  choose,
  playMulticompile,
  selectCopy,
  setupMulticompile,
} from "../../../../tests/chrysalid-matrix/outsourced-multicompile/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1035: {
    title: "Outsourced Multicompile",
    type: "operation",
    localizations: {
      de: { title: "Ausgelagerte Mehrfachkompilierung", rulesText: "" },
      fr: { title: testCardTitle(1035, "fr"), rulesText: "" },
    },
  },
  444: {
    title: "Crystal Wall",
    type: "ice",
    localizations: {
      de: { title: testCardTitle(444, "de"), rulesText: "" },
      fr: { title: testCardTitle(444, "fr"), rulesText: "" },
    },
  },
};
function render(
  locale: keyof typeof messages,
  view: ReturnType<typeof getPlayerView>,
  side: "corp" | "runner",
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel
        events={view.publicEvents}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={presentations}
        cardLanguage={locale}
        displayMode="text-card"
        detailMode="simple"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "in $locale for $side, distinguishes the private plan from the actual installed/reezzed fort and both payments",
  ({ locale, side }) => {
    const f = setupMulticompile(13, "chronicle", 2, 444);
    const decoy = addCorpCardToHqForTest(
      f.state,
      435,
      "unrelated-hidden-card-chronicle",
    );
    const open = playMulticompile(f.state, f.source);
    expect(open.corp.credits).toBe(f.state.corp.credits - 4);
    expect(open.corp.clicks).toBe(f.state.corp.clicks - 1);
    const openView = getPlayerView(open, side);
    const opened = render(locale, openView, side);
    expect(opened).toContain(
      {
        de: "plant die gleichnamigen HQ-Karten verdeckt",
        en: "same-title HQ copies privately",
        fr: "planifie en privé",
      }[locale],
    );
    expect(spacedMarkupText(opened)).not.toContain(testCardTitle(444, locale));
    const queue = selectCopy(
      selectCopy(open, f.copies[0]!, "hq"),
      f.copies[1]!,
      "hq",
    );
    expect(queue.corp.credits).toBe(open.corp.credits);
    expect(queue.corp.hq).toEqual(expect.arrayContaining(f.copies));
    for (const id of f.copies)
      expect(queue.cardInstances[id]!.rezzed).toBe(false);
    const planned = getPlayerView(queue, side);
    for (const id of f.copies)
      expect(JSON.stringify(planned.publicEvents)).not.toContain(id);
    if (side === "corp") {
      const choice = openView.pendingChoice!;
      const option = choice.options.find(
        (o) => o.value === f.copies[0] && o.metadata?.targetServerId === "hq",
      )!;
      expect(choicePromptPresentationLabel(choice, locale)).not.toContain(
        "missing choice",
      );
      expect(
        choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          presentations,
          openView,
        ),
      ).toMatch(/HQ|QG/);
      const commit = planned.pendingChoice!.options.find(
        (o) => o.id === "commit",
      )!;
      expect(
        choiceOptionPresentationLabel(
          planned.pendingChoice!,
          commit,
          locale,
          presentations,
          planned,
        ),
      ).toMatch(/\b2\b/u);
    } else {
      expect(openView.pendingChoice?.options ?? []).toHaveLength(0);
      expect(planned.pendingChoice?.options ?? []).toHaveLength(0);
    }
    expect(spacedMarkupText(render(locale, planned, side))).not.toContain(
      testCardTitle(444, locale),
    );
    const result = choose(queue, "commit");
    expect(result.corp.credits).toBe(queue.corp.credits - 1 - 8);
    expect(result.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(
      f.copies,
    );
    expect(result.corp.hq).toContain(decoy);
    for (const id of f.copies)
      expect(result.cardInstances[id]!.rezzed).toBe(true);
    const completed = getPlayerView(result, side);
    const receipt = completed.publicEvents.at(-1)!.publicPayload;
    expect(receipt).toMatchObject({
      multicompileStatus: "complete",
      multicompileInstallCredits: 1,
      multicompileRezCredits: 8,
    });
    expect(
      JSON.parse(String(receipt.multicompilePublicStepsJson)),
    ).toMatchObject([
      { definitionId: 444, serverId: "hq", installCredits: 0, rezCredits: 4 },
      { definitionId: 444, serverId: "hq", installCredits: 1, rezCredits: 4 },
    ]);
    const html = render(locale, completed, side);
    expect(html).toContain(testCardTitle(1035, locale));
    expect(html).toContain(testCardTitle(444, locale));
    expect(html).toContain(
      {
        de: "installiert und gerezzt",
        en: "installed and rezzed",
        fr: "installé et rezzé",
      }[locale],
    );
    expect(accessibleCreditText(html)).toContain(
      "1 " + { de: "Credit", en: "credit", fr: "crédit" }[locale],
    );
    expect(accessibleCreditText(html)).toContain(
      "8 " + { de: "Credits", en: "credits", fr: "crédits" }[locale],
    );
    expect(JSON.stringify(completed.publicEvents)).not.toContain(decoy);
  },
);
