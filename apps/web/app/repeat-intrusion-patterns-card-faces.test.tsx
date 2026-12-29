import { describe, expect, it } from "vitest";
import { getPublicCardView } from "@netgrid/cards/server";
import { repeatIntrusionPatternsCardImageData } from "@netgrid/runtime-data/display-assets";
import { expectPrintedCardFaces } from "../test-utils/printed-card-face";
import { cardImageLanguage, fullCardImageBinding } from "./card-image-manifest";
import { localCardImageUrl } from "../features/cards/card-image-service";
import { resolveCardDisplayText } from "../features/cards/card-display-text";

const cards = [
  { cardId: 1315, kind: "resource", number: "r067" },
  { cardId: 1314, kind: "resource", number: "r060" },
  { cardId: 1313, kind: "program", number: "r016" },
  { cardId: 1312, kind: "ice", number: "c022" },
  { cardId: 1311, kind: "ice", number: "c012" },
  { cardId: 1310, kind: "upgrade", number: "c075" },
  { cardId: 1309, kind: "upgrade", number: "c076" },
  { cardId: 1308, kind: "operation", number: "c048" },
  { cardId: 1307, kind: "hardware", number: "r042" },
  { cardId: 1306, kind: "hardware", number: "r040" },
  { cardId: 1305, kind: "upgrade", number: "c074" },
  { cardId: 1304, kind: "asset", number: "c068" },
  { cardId: 1303, kind: "asset", number: "c065" },
  { cardId: 1302, kind: "asset", number: "c061" },
  { cardId: 1301, kind: "program", number: "r014" },
  { cardId: 1300, kind: "resource", number: "r068" },
  { cardId: 1299, kind: "resource", number: "r062" },
  { cardId: 1298, kind: "resource", number: "r055" },
  { cardId: 1297, kind: "resource", number: "r065" },
  { cardId: 1296, kind: "resource", number: "r063" },
  { cardId: 1295, kind: "asset", number: "c057" },
  { cardId: 1294, kind: "operation", number: "c052" },
  { cardId: 1293, kind: "resource", number: "r058" },
  { cardId: 1292, kind: "resource", number: "r075" },
  { cardId: 1291, kind: "event", number: "r029" },
  { cardId: 1290, kind: "event", number: "r031" },
  { cardId: 1289, kind: "event", number: "r026" },
  { cardId: 1288, kind: "operation", number: "c051" },
  { cardId: 1287, kind: "operation", number: "c046" },
  { cardId: 1286, kind: "operation", number: "c047" },
  { cardId: 1281, kind: "resource", number: "r048" },
  { cardId: 1282, kind: "resource", number: "r053" },
  { cardId: 1283, kind: "resource", number: "r059" },
  { cardId: 1284, kind: "resource", number: "r064" },
  { cardId: 1285, kind: "resource", number: "r076" },
  { cardId: 1280, kind: "resource", number: "r061" },
  { cardId: 1279, kind: "hardware", number: "r044" },
  { cardId: 1278, kind: "hardware", number: "r041" },
  { cardId: 1277, kind: "hardware", number: "r039" },
  { cardId: 1197, kind: "event", number: "r020" },
  { cardId: 1185, kind: "program", number: "r008" },
  { cardId: 1186, kind: "program", number: "r009" },
  { cardId: 1202, kind: "event", number: "r025" },
  { cardId: 1210, kind: "event", number: "r033" },
  { cardId: 1276, kind: "hardware", number: "r043" },
  { cardId: 1145, kind: "operation", number: "c045" },
  { cardId: 1150, kind: "operation", number: "c050" },
  { cardId: 1158, kind: "asset", number: "c058" },
  { cardId: 1162, kind: "asset", number: "c062" },
  { cardId: 1106, kind: "agenda", number: "c006" },
  { cardId: 1275, kind: "resource", number: "r077" },
  { cardId: 1274, kind: "resource", number: "r073" },
  { cardId: 1273, kind: "resource", number: "r072" },
  { cardId: 1272, kind: "resource", number: "r071" },
  { cardId: 1271, kind: "resource", number: "r070" },
  { cardId: 1270, kind: "resource", number: "r069" },
  { cardId: 1269, kind: "resource", number: "r066" },
  { cardId: 1268, kind: "resource", number: "r057" },
  { cardId: 1267, kind: "resource", number: "r050" },
  { cardId: 1266, kind: "resource", number: "r047" },
  { cardId: 1207, kind: "event", number: "r030" },
  { cardId: 1205, kind: "event", number: "r028" },
  { cardId: 1204, kind: "event", number: "r027" },
  { cardId: 1201, kind: "event", number: "r024" },
  { cardId: 1200, kind: "event", number: "r023" },
  { cardId: 1196, kind: "event", number: "r019" },
  { cardId: 1192, kind: "program", number: "r015" },
  { cardId: 1189, kind: "program", number: "r012" },
  { cardId: 1187, kind: "program", number: "r010" },
  { cardId: 1181, kind: "program", number: "r004" },
  { cardId: 1110, kind: "agenda", number: "c010" },
  { cardId: 1113, kind: "ice", number: "c013" },
  { cardId: 1127, kind: "ice", number: "c027" },
  { cardId: 1137, kind: "ice", number: "c037" },
  { cardId: 1116, kind: "ice", number: "c016" },
  { cardId: 1134, kind: "ice", number: "c034" },
  { cardId: 1118, kind: "ice", number: "c018" },
  { cardId: 1128, kind: "ice", number: "c028" },
  { cardId: 1130, kind: "ice", number: "c030" },
  { cardId: 1129, kind: "ice", number: "c029" },
  { cardId: 1114, kind: "ice", number: "c014" },
  { cardId: 1120, kind: "ice", number: "c020" },
  { cardId: 1121, kind: "ice", number: "c021" },
  { cardId: 1123, kind: "ice", number: "c023" },
  { cardId: 1124, kind: "ice", number: "c024" },
  { cardId: 1125, kind: "ice", number: "c025" },
  { cardId: 1136, kind: "ice", number: "c036" },
  { cardId: 1140, kind: "ice", number: "c040" },
  { cardId: 1138, kind: "ice", number: "c038" },
  { cardId: 1143, kind: "ice", number: "c043" },
  { cardId: 1149, kind: "operation", number: "c049" },
  { cardId: 1154, kind: "operation", number: "c054" },
  { cardId: 1155, kind: "operation", number: "c055" },
  { cardId: 1156, kind: "operation", number: "c056" },
  { cardId: 1159, kind: "asset", number: "c059" },
  { cardId: 1141, kind: "ice", number: "c041" },
  { cardId: 1107, kind: "agenda", number: "c007" },
  { cardId: 1101, kind: "agenda", number: "c001" },
  { cardId: 1103, kind: "agenda", number: "c003" },
  { cardId: 1104, kind: "agenda", number: "c004" },
  { cardId: 1105, kind: "agenda", number: "c005" },
  { cardId: 1111, kind: "agenda", number: "c011" },
  { cardId: 1177, kind: "upgrade", number: "c077" },
  { cardId: 1109, kind: "agenda", number: "c009" },
  { cardId: 1166, kind: "asset", number: "c066" },
  { cardId: 1163, kind: "asset", number: "c063" },
  { cardId: 1160, kind: "asset", number: "c060" },
  { cardId: 1169, kind: "asset", number: "c069" },
  { cardId: 1170, kind: "upgrade", number: "c070" },
  { cardId: 1115, kind: "ice", number: "c015" },
  { cardId: 1117, kind: "ice", number: "c017" },
  { cardId: 1171, kind: "upgrade", number: "c071" },
  { cardId: 1172, kind: "upgrade", number: "c072" },
  { cardId: 1142, kind: "ice", number: "c042" },
  { cardId: 1144, kind: "ice", number: "c044" },
  { cardId: 1184, kind: "program", number: "r007" },
  { cardId: 1190, kind: "program", number: "r013" },
  { cardId: 1194, kind: "program", number: "r017" },
  { cardId: 1195, kind: "event", number: "r018" },
  { cardId: 1209, kind: "event", number: "r032" },
  { cardId: 1212, kind: "event", number: "r035" },
  { cardId: 1213, kind: "event", number: "r036" },
  { cardId: 1214, kind: "hardware", number: "r037" },
  { cardId: 1259, kind: "hardware", number: "r045" },
  { cardId: 1260, kind: "hardware", number: "r046" },
  { cardId: 1261, kind: "resource", number: "r049" },
  { cardId: 1262, kind: "resource", number: "r051" },
  { cardId: 1263, kind: "resource", number: "r052" },
  { cardId: 1264, kind: "resource", number: "r056" },
  { cardId: 1265, kind: "resource", number: "r074" },
] as const;

describe("Repeat Intrusion Patterns added card faces", () => {
  it.each(repeatIntrusionPatternsCardImageData.cards)(
    "binds the French title and rules for $printingId to the printed edition",
    ({ cardId, title }) => {
      const card = getPublicCardView(cardId)!;
      const french = card.localizations?.fr;
      if (!french) throw new Error(`Missing French RIP text: ${cardId}`);
      expect(title.fr).toBe(french.title);
      expect(
        resolveCardDisplayText(cardId, card.title, card.rulesText, "fr", {
          [cardId]: card,
        }),
      ).toMatchObject({ title: french.title, rulesText: french.rulesText });
      if (french.title !== card.title) {
        // A French title can contain the English spelling, e.g. Labyrinthe.
        const remaining = french.rulesText.replaceAll(french.title, "");
        expect(remaining).not.toContain(card.title);
      }
    },
  );

  it.each([
    [1101, "Aveu de culpabilité", "Admission of Guilt"],
    [1292, "Licence WNS", "Licensed by WNS"],
  ] as const)(
    "uses the French name in both references on %i",
    (id, title, alias) => {
      const french = getPublicCardView(id)!.localizations!.fr!;
      expect(french.title).toBe(title);
      expect(french.rulesText.split(title)).toHaveLength(3);
      expect(french.rulesText).not.toContain(alias);
    },
  );

  it.each(cards)(
    "publishes all three full-card faces for $cardId in the deck and game views",
    ({ cardId, kind, number }) => {
      const view = getPublicCardView(cardId);
      if (!view) throw new Error(`Missing RIP card view: ${cardId}`);
      expect(view).toMatchObject({
        cardType: kind,
        printings: expect.arrayContaining([
          expect.objectContaining({
            printingId: `repeat_intrusion_patterns_rip-${number}`,
          }),
        ]),
      });
      const entry = repeatIntrusionPatternsCardImageData.cards.find(
        (card) => card.cardId === cardId,
      );
      expect(entry).toBeDefined();
      expect(entry!.printingId).toBe(`repeat_intrusion_patterns_rip-${number}`);
      expect(entry!.title).toMatchObject({
        de: view.localizations?.de?.title,
        en: view.title,
        fr: view.localizations?.fr?.title,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        expect(cardImageLanguage(cardId, locale)).toBe(locale);
        expect(fullCardImageBinding(cardId, locale)).toMatchObject({
          printingId: entry!.printingId,
          file: entry![locale].file,
          sha256: entry![locale].sha256,
        });
        expectPrintedCardFaces(
          { ...entry!, sourceSetId: "repeat-intrusion-patterns" },
          locale,
          kind,
        );
      }
      const frenchUrl = new URL(localCardImageUrl(cardId, { language: "fr" })!, "http://netgrid.local");
      expect(frenchUrl.pathname).toBe(`/api/card-images/${cardId}`);
      expect(frenchUrl.searchParams.get("skin")).toBe("fr");
      expect(frenchUrl.searchParams.get("v")).toBe(entry!.fr.sha256);
      expect(frenchUrl.searchParams.get("source")).toBe("netgrid");
    },
  );
});
