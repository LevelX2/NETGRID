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

// Shared by the two audits of the recorded Chronicle corpus. These abilities
// name a public card even when their choice events omit its definition ID.
export function chronicleCorpusTitles(language: "de" | "en" | "fr") {
  return {
    298: { title: testCardTitle(298, language) },
    537: { title: testCardTitle(537, language) },
  };
}
