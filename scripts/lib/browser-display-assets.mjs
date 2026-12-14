/** Project only the fields read by the Web image lookup and title presentation. */
export function projectBrowserDisplayAssets({
  localizedDeCardSkinData,
  fullCardImageCollections,
}) {
  return {
    schemaVersion: "browser-display-assets-v1",
    localizedDeCardSkinData: {
      cards: localizedDeCardSkinData.cards
        .filter((card) => card.displayOnly === true)
        .map((card) => ({
          cardId: card.cardId,
          printingId: card.printingId,
          displayOnly: card.displayOnly,
          localizedTitle: card.localizedTitle,
          rendered: { full: card.rendered.full },
        })),
    },
    fullCardImageCollections: fullCardImageCollections.map(
      ({ assetDirectory, data }) => ({
        assetDirectory,
        data: {
          schemaVersion: data.schemaVersion,
          imageFormat: data.imageFormat,
          ...(data.setId === undefined ? {} : { setId: data.setId }),
          ...(data.assetDirectory === undefined
            ? {}
            : { assetDirectory: data.assetDirectory }),
          cards: data.cards.map((card) => ({
            cardId: card.cardId,
            printingId: card.printingId,
            title: Object.fromEntries(
              ["de", "en", "fr"]
                .filter((language) => Object.hasOwn(card.title, language))
                .map((language) => [language, card.title[language]]),
            ),
            ...Object.fromEntries(
              ["en", "de", "fr"]
                .filter((language) => Object.hasOwn(card, language))
                .map((language) => [
                  language,
                  {
                    file: card[language].file,
                    sha256: card[language].sha256,
                  },
                ]),
            ),
          })),
        },
      }),
    ),
  };
}

export function browserDisplayAssetsSource(assets) {
  return `${JSON.stringify(projectBrowserDisplayAssets(assets), null, 2)}\n`;
}
