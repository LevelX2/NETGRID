import { getPublicCardView } from "../../packages/cards/src/server/index";

// Read the published translation independently of the UI's title resolver.
export function testCardTitle(
  id: number,
  language: "de" | "en" | "fr",
): string {
  const card = getPublicCardView(id);
  const title =
    language === "en" ? card?.title : card?.localizations?.[language]?.title;
  if (!title?.trim())
    throw new Error(`Missing public card title: ${id} (${language})`);
  return title;
}

// Both audits need localized titles for public cards absent from the
// recorded catalogs, including implicit sources of choice events.
export function chronicleCorpusTitles(language: "de" | "en" | "fr") {
  return {
    21: { title: testCardTitle(21, language) },
    29: { title: testCardTitle(29, language) },
    210: { title: testCardTitle(210, language) },
    214: { title: testCardTitle(214, language) },
    215: { title: testCardTitle(215, language) },
    219: { title: testCardTitle(219, language) },
    258: { title: testCardTitle(258, language) },
    261: { title: testCardTitle(261, language) },
    287: { title: testCardTitle(287, language) },
    298: { title: testCardTitle(298, language) },
    306: { title: testCardTitle(306, language) },
    373: { title: testCardTitle(373, language) },
    374: { title: testCardTitle(374, language) },
    388: { title: testCardTitle(388, language) },
    398: { title: testCardTitle(398, language) },
    411: { title: testCardTitle(411, language) },
    440: { title: testCardTitle(440, language) },
    442: { title: testCardTitle(442, language) },
    453: { title: testCardTitle(453, language) },
    486: { title: testCardTitle(486, language) },
    488: { title: testCardTitle(488, language) },
    491: { title: testCardTitle(491, language) },
    525: { title: testCardTitle(525, language) },
    535: { title: testCardTitle(535, language) },
    537: { title: testCardTitle(537, language) },
    561: { title: testCardTitle(561, language) },
    563: { title: testCardTitle(563, language) },
    710: { title: testCardTitle(710, language) },
  };
}
