import { getPlayerView } from "../../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  corpFromRunner,
  makeServiceRun,
  offer,
  RD_TRASH,
  removeOffer,
  servicePosition,
} from "../../../../tests/chrysalid-matrix/archive-storage-service/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { ArchiveServiceBadge } from "../game-board/ArchiveServiceBadge";

const messages = { de, en, fr };
const f = servicePosition(false, "chronicle");
const started = makeServiceRun(f.state, f.source);
const filled = servicePosition(true, "chronicle-occupied");
const missed = makeServiceRun(filled.state, filled.source);
const corp = corpFromRunner(started);
corp.corp.clicks = 3;
corp.corp.credits = 5;
const operation = addCorpCardToHqForTest(
  corp,
  RD_TRASH,
  "archives_chronicle_income",
);
const after = apply(
  corp,
  offer(
    corp,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === operation &&
      a.payload?.operationRdTrashAmount === 2,
  ),
);
const final = apply(after, removeOffer(after)!);
const publishedIds = after.eventLog.at(-1)?.publicPayload.archiveServiceTrashedDefinitionIds;
if (typeof publishedIds !== "string") throw Error("missing public archive service target identities");
const ids=publishedIds.split(",").map(Number);

for (const locale of ["de", "en", "fr"] as const) {
  const title = {
    de: "Archivierungsdienst",
    en: "Archive Storage Service",
    fr: "Service de stockage des archives",
  }[locale];
  const cards = {
    1056: { title, displayTitle: title },
    ...Object.fromEntries(
      ids.map((id) => [
        id,
        { title: `PUBLIC-${id}`, displayTitle: `PUBLIC-${id}` },
      ]),
    ),
  };
  for (const side of ["corp", "runner"] as const) {
    it(`renders actual place, no-payoff, Corp trash and removal for ${side} in ${locale}`, () => {
      const visibleEvents = [
        getPlayerView(started, side).publicEvents.find(
          (e) => e.publicPayload.archiveServiceStage === "placed",
        )!,
        getPlayerView(missed, side).publicEvents.find(
          (e) => e.publicPayload.archiveServiceStage === "not_empty",
        )!,
        getPlayerView(after, side).publicEvents.find(
          (e) => e.publicPayload.archiveServiceTrashCount === 2,
        )!,
        getPlayerView(final, side).publicEvents.find(
          (e) => e.publicPayload.archiveServiceStage === "removed",
        )!,
      ];
      const html = visibleEvents
        .map((event) =>
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages[locale]}>
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                cardLanguage={locale}
                displayMode="text-card"
                detailMode="simple"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        )
        .join("\n");
      expect(html).toContain(title);
      for (const id of ids) expect(html).toContain(`PUBLIC-${id}`);
      expect(html).toContain(
        {
          de: "Der Runner erhält ",
          en: "Runner gains ",
          fr: "Le Runner gagne ",
        }[locale],
      );
      expect(html).toContain('data-credit-amount="2"');
      expect(html).not.toContain(
        {
          de: "verdeckt getrasht",
          en: "cards face down from the top of R&D",
          fr: "cartes du dessus de R&amp;D effacées face cachée",
        }[locale],
      );
      expect(html).toContain(
        {
          de: "Kein Dienstmarker und kein Tag",
          en: "No Service counter or tag",
          fr: "Aucun pion Service ni tag",
        }[locale],
      );
      expect(html).toContain(
        {
          de: "für 1 Aktion und ",
          en: "for 1 action and ",
          fr: "pour 1 action et ",
        }[locale],
      );
      expect(html).toContain('data-credit-amount="1"');
    });
  }
}
it("renders the living Archives marker after card removal, with an actionable removal control only for Corp", () => {
  const removed = apply(
    corp,
    offer(
      corp,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
    ),
  );
  const html = (side: "corp" | "runner") =>
    renderToStaticMarkup(
      <IntlProvider locale="en" messages={en}>
        <ArchiveServiceBadge
          view={getPlayerView(removed, side)}
          disabled={false}
          onAction={() => {}}
        />
      </IntlProvider>,
    );
  expect(removed.runner.heap).toContain(f.source);
  expect(html("corp")).toContain("Service counters: 1");
  expect(html("runner")).toContain("Service counters: 1");
  expect(html("corp")).toContain("Remove Service counter (1 action, 1 credit)");
  expect(html("runner")).not.toContain(
    "Remove Service counter (1 action, 1 credit)",
  );
});
