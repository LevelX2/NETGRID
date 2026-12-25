/** Project only the fields read by the Web image lookup and title presentation. */
export function projectBrowserDisplayAssets({
  localizedDeCardSkinData,
  fullCardImageCollections,
  systemIdentities,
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
          rendered: {
            full: card.rendered.full,
            ...(card.rendered.fullByteSize === undefined
              ? {}
              : { fullByteSize: card.rendered.fullByteSize }),
            ...(card.rendered.fullSha256 === undefined
              ? {}
              : { fullSha256: card.rendered.fullSha256 }),
          },
        })),
    },
    ...(systemIdentities === undefined ? {} : { systemIdentities }),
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
                    ...(card[language].byteSize === undefined
                      ? {}
                      : { byteSize: card[language].byteSize }),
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
