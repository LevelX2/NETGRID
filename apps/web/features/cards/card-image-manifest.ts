import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import type { CardLanguage } from "../settings/settings-model";
import {
  localizedDeCardSkinData as localizedDeCardSkin,
  fullCardImageCollections,
  systemIdentities,
} from "@netgrid/runtime-data/browser-display-assets";

export const LOCAL_CARD_IMAGE_VERSION = "2026-12-06-lossless-webp-assets-4";
export const LOCALIZED_DE_CARD_IMAGE_VERSION =
  "2026-12-21-localized-de-webp-25";

export const GENERATED_CARD_IMAGE_PREVIEW_VERSION = "1";

const GENERATED_CARD_IMAGE_ENTRIES = [
  [3, "corp_identity_001", "generated-identities/corp_identity_001.webp"],
  [
    4,
    "efficient_fracter",
    "generated-icebreakers/efficient_fracter.webp",
    "7110406b366a256b4782e4c29e1cb92f6eff02fa8ecb2d563a37544bab1746d9",
    1087920,
  ],
  [587, "runner_identity_001", "generated-identities/runner_identity_001.webp"],
  [
    588,
    "simple_agenda",
    "generated-agendas/simple_agenda.webp",
    "62788f72627e4a745fd22cea472bea509d077b7133b98f493776c01129ba7a7a",
    546190,
  ],
  [
    589,
    "simple_barrier_ice",
    "generated-ice/simple_barrier_ice.webp",
    "61cc5bccacf5fe77f90d37634d4084c51cc529164a108d7375c1cfab9841d2fa",
    849736,
  ],
  [
    590,
    "simple_code_gate_ice",
    "generated-ice/simple_code_gate_ice.webp",
    "33957047cd14571ef47d4c4e6fb277a12fcba6a434ffdd6251b44725d480bbbd",
    812580,
  ],
  [
    591,
    "simple_decoder",
    "generated-icebreakers/simple_decoder.webp",
    "94b3b78b6b142aefcc8b934aa9e6352c22c4611d02f83c3b09a83d21644972ce",
    1037558,
  ],
  [
    592,
    "simple_draw_event",
    "generated-events/simple_draw_event.webp",
    "831e89a45bf635adc9bee083889a2bdb547ff96d9017aeb8858dc155e4a9cf93",
    684574,
  ],
  [
    593,
    "simple_draw_operation",
    "generated-operations/simple_draw_operation.webp",
    "c31ec5cb99ad091f420d68200d190f1f053235759a819d2fa3167d65bf280921",
    1907308,
  ],
  [
    594,
    "simple_economy_asset",
    "generated-assets/simple_economy_asset.webp",
    "80db660b6f42f8c2ced087d617892bb77359c4ecbb7eb233c7bd43041807f068",
    720094,
  ],
  [
    595,
    "simple_economy_event",
    "generated-events/simple_economy_event.webp",
    "3fdd4585c2f4b413c0236f03ee61f9fda046c835664cb081601ccab32500a3a3",
    780884,
  ],
  [
    596,
    "simple_economy_operation",
    "generated-operations/simple_economy_operation.webp",
    "e2add26209fc38239a71315c11574fa466690ff73d4d3368098a8e3b3c8cea18",
    1762310,
  ],
  [
    597,
    "simple_fracter",
    "generated-icebreakers/simple_fracter.webp",
    "521c853bdd994fb1e92e2f6fb493f3fec0fd94e1cfb7ed24dd92717e048c1a60",
    1106814,
  ],
  [
    598,
    "simple_killer",
    "generated-icebreakers/simple_killer.webp",
    "ec13b6d0ca13d84f89c15a81e8a0fb745833f7f6cf72e6a65d913a0a05d9ffd6",
    1097926,
  ],
  [
    599,
    "simple_priority_agenda",
    "generated-agendas/simple_priority_agenda.webp",
    "bd3fb6a1fc155dcd39d4cb285f83bd0b6f264175b745323b6f22bdbf58cb581b",
    575010,
  ],
  [
    600,
    "simple_run_event",
    "generated-events/simple_run_event.webp",
    "d42db58b6958d150fe1de3a045eeff9a2bd1790906db075c1251f441c13a5edc",
    750374,
  ],
  [
    601,
    "simple_sentry_ice",
    "generated-ice/simple_sentry_ice.webp",
    "5503524b656cfc374889830b04c7e8ce569cac76110e322a70dd49182842ab8c",
    776834,
  ],
  [
    602,
    "simple_setup_hardware",
    "generated-hardware/simple_setup_hardware.webp",
    "a1db125fc43c21978807215135a133d5ec0ccf0c34b82a8930f68fe39b500c21",
    1632432,
  ],
  [
    603,
    "simple_tag_ice",
    "generated-ice/simple_tag_ice.webp",
    "54fec0426d9852c26dcea346fedee1c990a3a78e0a048bb91ac9139c3ed24afb",
    714960,
  ],
  [
    604,
    "simple_tag_punishment_operation",
    "generated-operations/simple_tag_punishment_operation.webp",
    "9bb7419c21580d4c45be246458bc19e92875712425e1651ea631aec966c1d8f5",
    1784906,
  ],
  [
    605,
    "simple_taxing_barrier_ice",
    "generated-ice/simple_taxing_barrier_ice.webp",
    "1a61f8bb75608d1e818f8d980f39d9c6dd54860d10426251e5006c3c7efed011",
    831466,
  ],
  [
    606,
    "simple_upgrade",
    "generated-assets/simple_upgrade.webp",
    "5b0b266c6a70ce5bd39c652cb155364650df70bca67c1c4943cecc634fdd1bf9",
    1526712,
  ],
  [
    607,
    "v08_adaptive_killer",
    "generated-icebreakers/v08_adaptive_killer.webp",
    "497c7ce950c2d874c304df79ea681d63ba92bc6ce00dfea756478825eff0686a",
    1142806,
  ],
  [
    608,
    "v08_archive_planning_operation",
    "generated-operations/v08_archive_planning_operation.webp",
    "9a80cfd6914699fd62716f92383a7ef4725d230f62c091c9384349ac06906d02",
    1999332,
  ],
  [
    609,
    "v08_burst_credit_event",
    "generated-events/v08_burst_credit_event.webp",
    "73f9f3186dd5f8f6a076dc720fd49a89d92dbbf29a0e926750a031b2e1c0ddff",
    713670,
  ],
  [
    610,
    "v08_cashout_asset",
    "generated-assets/v08_cashout_asset.webp",
    "c8178f0c9bf1991b289a8f867672ac61f22e644511c5883f5e4ca79174aa4dfe",
    740894,
  ],
  [
    611,
    "v08_credit_surge_operation",
    "generated-operations/v08_credit_surge_operation.webp",
    "7e20a412dd8b983b6d5ba3e92f5b0f050210dc9c44ff01ab3414086e529e2056",
    1617016,
  ],
  [
    612,
    "v08_deep_draw_event",
    "generated-events/v08_deep_draw_event.webp",
    "fb7cde06ef4a5a65c2208297c8859394c7f0302fc625d156d5df15585db0c7b7",
    734046,
  ],
  [
    613,
    "v08_gate_ice",
    "generated-ice/v08_gate_ice.webp",
    "4a4b74068537cbd6f1c5c6dad12bc716de869da9426ce4b5c9c172ce7dbd83b5",
    747880,
  ],
  [
    614,
    "v08_memory_chip",
    "generated-hardware/v08_memory_chip.webp",
    "f7039ede9efe6609c74b6f885b1030684de042b7adad61e82009d38b29986fe3",
    1695052,
  ],
  [
    615,
    "v08_overclock_run_event",
    "generated-events/v08_overclock_run_event.webp",
    "d101ec1a7bcae649871b3ac1286c85684d15a677fd972c955831c4d6433153da",
    834626,
  ],
  [
    616,
    "v08_precise_decoder",
    "generated-icebreakers/v08_precise_decoder.webp",
    "f7f42d562e72da20ce6cdc343815fe16a61b63294667eaa8efb011f8c62e908d",
    1069034,
  ],
  [
    617,
    "v08_project_agenda",
    "generated-agendas/v08_project_agenda.webp",
    "485d494c975ba77e5d89b0c0f59f51d15a4b3e78b462e413bab9b4e3d4a11d8a",
    527338,
  ],
  [
    618,
    "v08_steady_fracter",
    "generated-icebreakers/v08_steady_fracter.webp",
    "ca536374c3b4ce2e14884a04eee3da45996c52761f6b881dcc255cdb4eb87477",
    1129410,
  ],
  [
    619,
    "v08_wall_ice",
    "generated-ice/v08_wall_ice.webp",
    "52457477c49581a2b661a7e5efb4cb40aad058ded65d74c9cfdf9712c42cad95",
    824014,
  ],
  [
    620,
    "v08_watchdog_ice",
    "generated-ice/v08_watchdog_ice.webp",
    "6da25623024ab3404f474504575db97b5364dbefa1d248a5a0fa283fe7c2926c",
    723892,
  ],
] as const;

export const GENERATED_CARD_IMAGES: Readonly<Record<string, string>> =
  Object.fromEntries([
    ...GENERATED_CARD_IMAGE_ENTRIES.map(([, printingId, asset]) => [
      printingId,
      asset,
    ]),
    ...fullCardImageCollections.flatMap(({ data }) =>
      data.cards.map((card) => [card.printingId, card.en.file]),
    ),
  ]);

type FullCardImageEdition = { file: string; sha256: string; byteSize?: number };
type FullCardImageDefinition = {
  cardId: CardDefinitionId;
  printingId: string;
  en: FullCardImageEdition;
  de?: FullCardImageEdition;
  fr?: FullCardImageEdition;
  title: Partial<Record<CardLanguage, string>>;
};
type FullCardImageRegistration = {
  definition: FullCardImageDefinition;
  assetDirectory: string;
  validCollection: boolean;
};

type FullCardImageCollection = {
  assetDirectory: string;
  data: {
    schemaVersion: string;
    imageFormat: string;
    setId?: string;
    assetDirectory?: string;
    cards: readonly FullCardImageDefinition[];
  };
};

const collections: readonly FullCardImageCollection[] =
  fullCardImageCollections;
const FULL_CARD_IMAGES_BY_ID = new Map<
  CardDefinitionId,
  FullCardImageRegistration
>(
  collections.flatMap(({ data, assetDirectory }) => {
    const validCollection =
      data.imageFormat === "full_card" &&
      ((data.schemaVersion === "generated-set-card-images-v1" &&
        assetDirectory === `generated-${data.setId}`) ||
        (data.schemaVersion === "generated-card-images-v1" &&
          data.assetDirectory === assetDirectory));
    return data.cards.map(
      (card) =>
        [
          card.cardId,
          {
            definition: card,
            assetDirectory,
            validCollection,
          },
        ] as const,
    );
  }),
);

export function isFullCardImageId(
  cardId: CardDefinitionId | undefined | null,
): cardId is CardDefinitionId {
  return isCardDefinitionId(cardId) && FULL_CARD_IMAGES_BY_ID.has(cardId);
}

/** An edition's declaration is separate from validation of its asset binding. */
export function hasFullCardImageEdition(
  cardId: CardDefinitionId | undefined | null,
  language: CardLanguage,
): boolean {
  if (!isCardDefinitionId(cardId)) return false;
  const definition = FULL_CARD_IMAGES_BY_ID.get(cardId)?.definition;
  return (
    definition !== undefined &&
    (language === "en" || Object.hasOwn(definition, language))
  );
}

/** Complete faces already contain their frame, title, values and rules. */
export function fullCardImageBinding(
  cardId: CardDefinitionId | undefined | null,
  language: CardLanguage,
):
  | { printingId: string; file: string; sha256: string; byteSize?: number }
  | undefined {
  if (!isCardDefinitionId(cardId)) return undefined;
  const registration = FULL_CARD_IMAGES_BY_ID.get(cardId),
    card = registration?.definition,
    asset = card?.[language];
  if (
    !card ||
    !asset ||
    !registration?.validCollection ||
    !/^[a-z0-9_-]+$/.test(card.printingId) ||
    !/^[a-f0-9]{64}$/.test(asset.sha256) ||
    asset.file !==
      `${registration.assetDirectory}/${card.printingId}-${language}-${asset.sha256.slice(0, 16)}.webp`
  )
    return undefined;
  return {
    printingId: card.printingId,
    file: asset.file,
    sha256: asset.sha256,
    ...(positiveSize(asset.byteSize) ? { byteSize: asset.byteSize } : {}),
  };
}

/** Client-facing identity and URL metadata retains its existing shape. */
export function fullCardImageAsset(
  cardId: CardDefinitionId | undefined | null,
  language: CardLanguage,
): { printingId: string; file: string; sha256: string } | undefined {
  const binding = fullCardImageBinding(cardId, language);
  if (!binding) return undefined;
  const { printingId, file, sha256 } = binding;
  return { printingId, file, sha256 };
}

/** Missing editions use English; invalid registered editions still fail closed. */
export function cardImageLanguage(
  cardId: CardDefinitionId | undefined | null,
  requested: CardLanguage,
): CardLanguage {
  if (!isCardDefinitionId(cardId) || requested === "en") return "en";
  if (hasFullCardImageEdition(cardId, requested)) return requested;
  return requested === "de" && isLocalizedDeCardImageId(cardId) ? "de" : "en";
}

export function localizedCardTitle(
  cardId: CardDefinitionId | undefined | null,
  language: CardLanguage,
): string | undefined {
  if (!isCardDefinitionId(cardId) || language === "en") return undefined;
  return (
    FULL_CARD_IMAGES_BY_ID.get(cardId)?.definition.title[language] ??
    (language === "de" ? localizedDeCardTitle(cardId) : undefined)
  );
}

export const LOCALIZED_DE_CARD_IMAGES: Record<string, string> =
  localizedDeCardImages();
export const LOCALIZED_DE_CARD_TITLES: Record<string, string> =
  localizedDeCardTitles();

const GENERATED_CARD_IMAGE_IDS = new Set<CardDefinitionId>(
  GENERATED_CARD_IMAGE_ENTRIES.map(([id]) => id),
);
const LOCALIZED_DE_CARD_IMAGE_IDS = new Set(
  localizedDeCardSkin.cards
    .filter((card) => card.displayOnly && card.rendered.full)
    .map((card) => card.cardId),
);

export function isGeneratedCardImageId(
  cardId: CardDefinitionId | undefined | null,
): cardId is CardDefinitionId {
  return (
    isCardDefinitionId(cardId) &&
    (GENERATED_CARD_IMAGE_IDS.has(cardId) || isFullCardImageId(cardId))
  );
}

export function isLocalizedDeCardImageId(
  cardId: CardDefinitionId | undefined | null,
): cardId is CardDefinitionId {
  return isCardDefinitionId(cardId) && LOCALIZED_DE_CARD_IMAGE_IDS.has(cardId);
}

export function localizedDeCardImagePath(
  cardId: string | undefined | null,
): string | undefined {
  if (typeof cardId !== "string") return undefined;
  return LOCALIZED_DE_CARD_IMAGES[cardId];
}

function positiveSize(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

type FixedCardImageAsset = {
  printingId: string;
  file: string;
  sha256?: string;
  byteSize?: number;
};

export function localizedDeCardImageAsset(
  cardId: CardDefinitionId,
): FixedCardImageAsset | undefined {
  const card = (localizedDeCardSkin as LocalizedDeCardSkin).cards?.find(
    (entry) => entry.cardId === cardId && entry.displayOnly === true,
  );
  if (
    !card ||
    typeof card.printingId !== "string" ||
    !/^[a-z0-9_-]+$/.test(card.printingId) ||
    card.rendered?.full !== `rendered/full/${card.printingId}.webp`
  )
    return undefined;
  const { full, fullSha256, fullByteSize } = card.rendered;
  return {
    printingId: card.printingId,
    file: full,
    ...(typeof fullSha256 === "string" && /^[a-f0-9]{64}$/.test(fullSha256)
      ? { sha256: fullSha256 }
      : {}),
    ...(positiveSize(fullByteSize) ? { byteSize: fullByteSize } : {}),
  };
}

// Only development cards have a fixed, repository-owned WebP binding.
export function testCardImageAsset(
  cardId: CardDefinitionId,
): Required<FixedCardImageAsset> | undefined {
  const entry = GENERATED_CARD_IMAGE_ENTRIES.find(([id]) => id === cardId);
  if (!entry || entry.length !== 5) return undefined;
  const [, printingId, file, sha256, byteSize] = entry;
  return { printingId, file, sha256, byteSize };
}

export function systemIdentityAsset(
  cardId: CardDefinitionId,
): FixedCardImageAsset | undefined {
  const entry = GENERATED_CARD_IMAGE_ENTRIES.find(
    ([id, , file]) => id === cardId && file.startsWith("generated-identities/"),
  );
  if (!entry) return undefined;
  const identity = systemIdentities.find((item) => item.cardId === cardId);
  if (
    !identity ||
    identity.printingId !== entry[1] ||
    identity.file !== entry[2] ||
    !/^[a-f0-9]{64}$/.test(identity.sha256) ||
    !positiveSize(identity.byteSize)
  )
    return undefined;
  return {
    printingId: identity.printingId,
    file: identity.file,
    sha256: identity.sha256,
    byteSize: identity.byteSize,
  };
}

export function localizedDeCardTitle(
  cardId: CardDefinitionId | undefined | null,
): string | undefined {
  if (!isCardDefinitionId(cardId)) return undefined;
  return (
    FULL_CARD_IMAGES_BY_ID.get(cardId)?.definition.title.de ??
    LOCALIZED_DE_CARD_TITLES[cardId]
  );
}

type LocalizedDeCardSkin = {
  cards?: Array<{
    cardId?: unknown;
    printingId?: unknown;
    displayOnly?: unknown;
    localizedTitle?: unknown;
    rendered?: {
      full?: unknown;
      fullSha256?: unknown;
      fullByteSize?: unknown;
    };
  }>;
};

function localizedDeCardImages(): Record<string, string> {
  const skin = localizedDeCardSkin as LocalizedDeCardSkin;
  const entries: Array<[string, string]> = [];
  for (const card of skin.cards ?? []) {
    if (
      typeof card.printingId !== "string" ||
      card.displayOnly !== true ||
      typeof card.rendered?.full !== "string"
    )
      continue;
    entries.push([card.printingId, card.rendered.full]);
  }
  return Object.fromEntries(entries);
}

function localizedDeCardTitles(): Record<string, string> {
  const skin = localizedDeCardSkin as LocalizedDeCardSkin;
  const entries: Array<[string, string]> = [];
  for (const card of skin.cards ?? []) {
    if (
      !isCardDefinitionId(card.cardId) ||
      card.displayOnly !== true ||
      typeof card.localizedTitle !== "string"
    )
      continue;
    entries.push([String(card.cardId), card.localizedTitle]);
  }
  return Object.fromEntries(entries);
}
