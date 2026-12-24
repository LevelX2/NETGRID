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
import { accessibleCreditText } from "../../test-utils/markup";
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
const trashed = corp.corp.rd.slice(0, 2);
const ids = trashed.map((id) => corp.cardInstances[id]!.definitionId);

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
      expect(started.archiveService?.markers).toBe(1);
      expect(started.runner.tags - f.state.runner.tags).toBe(1);
      expect(missed.archiveService?.markers ?? 0).toBe(0);
      expect(missed.runner.tags).toBe(filled.state.runner.tags);
      expect(after.corp.archives).toEqual(expect.arrayContaining(trashed));
      expect(trashed.every((id) => after.cardInstances[id]?.faceup)).toBe(true);
      expect(after.runner.credits - corp.runner.credits).toBe(2);
      expect(final.archiveService?.markers ?? 0).toBe(0);
      expect(final.corp.clicks).toBe(after.corp.clicks - 1);
      expect(final.corp.credits).toBe(after.corp.credits - 1);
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
      const reported =
        visibleEvents[2]!.publicPayload.archiveServiceTrashedDefinitionIds;
      expect(typeof reported).toBe("string");
      expect(String(reported).split(",").map(Number)).toEqual(ids);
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
      const visible = accessibleCreditText(html);
      expect(visible).toContain(title);
      for (const id of ids) expect(visible).toContain(`PUBLIC-${id}`);
      expect(visible).toContain(
        {
          de: "Der Runner erhält 2",
          en: "Runner gains 2",
          fr: "Le Runner gagne 2",
        }[locale],
      );
      expect(visible).not.toContain(
        {
          de: "verdeckt getrasht",
          en: "cards face down from the top of R&D",
          fr: "cartes du dessus de R&D effacées face cachée",
        }[locale],
      );
      expect(visible).toContain(
        {
          de: "Kein Dienstmarker und kein Tag",
          en: "No Service counter or tag",
          fr: "Aucun pion Service ni tag",
        }[locale],
      );
      expect(visible).toContain(
        {
          de: "für 1 Aktion und 1",
          en: "for 1 action and 1",
          fr: "pour 1 action et 1",
        }[locale],
      );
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
