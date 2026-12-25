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
  [4, "efficient_fracter", "generated-icebreakers/efficient_fracter.webp"],
  [587, "runner_identity_001", "generated-identities/runner_identity_001.webp"],
  [588, "simple_agenda", "generated-agendas/simple_agenda.webp"],
  [589, "simple_barrier_ice", "generated-ice/simple_barrier_ice.webp"],
  [590, "simple_code_gate_ice", "generated-ice/simple_code_gate_ice.webp"],
  [591, "simple_decoder", "generated-icebreakers/simple_decoder.webp"],
  [592, "simple_draw_event", "generated-events/simple_draw_event.webp"],
  [
    593,
    "simple_draw_operation",
    "generated-operations/simple_draw_operation.webp",
  ],
  [594, "simple_economy_asset", "generated-assets/simple_economy_asset.webp"],
  [595, "simple_economy_event", "generated-events/simple_economy_event.webp"],
  [
    596,
    "simple_economy_operation",
    "generated-operations/simple_economy_operation.webp",
  ],
  [597, "simple_fracter", "generated-icebreakers/simple_fracter.webp"],
  [598, "simple_killer", "generated-icebreakers/simple_killer.webp"],
  [
    599,
    "simple_priority_agenda",
    "generated-agendas/simple_priority_agenda.webp",
  ],
  [600, "simple_run_event", "generated-events/simple_run_event.webp"],
  [601, "simple_sentry_ice", "generated-ice/simple_sentry_ice.webp"],
  [
    602,
    "simple_setup_hardware",
    "generated-hardware/simple_setup_hardware.webp",
  ],
  [603, "simple_tag_ice", "generated-ice/simple_tag_ice.webp"],
  [
    604,
    "simple_tag_punishment_operation",
    "generated-operations/simple_tag_punishment_operation.webp",
  ],
  [
    605,
    "simple_taxing_barrier_ice",
    "generated-ice/simple_taxing_barrier_ice.webp",
  ],
  [606, "simple_upgrade", "generated-assets/simple_upgrade.webp"],
  [
    607,
    "v08_adaptive_killer",
    "generated-icebreakers/v08_adaptive_killer.webp",
  ],
  [
    608,
    "v08_archive_planning_operation",
    "generated-operations/v08_archive_planning_operation.webp",
  ],
  [
    609,
    "v08_burst_credit_event",
    "generated-events/v08_burst_credit_event.webp",
  ],
  [610, "v08_cashout_asset", "generated-assets/v08_cashout_asset.webp"],
  [
    611,
    "v08_credit_surge_operation",
    "generated-operations/v08_credit_surge_operation.webp",
  ],
  [612, "v08_deep_draw_event", "generated-events/v08_deep_draw_event.webp"],
  [613, "v08_gate_ice", "generated-ice/v08_gate_ice.webp"],
  [614, "v08_memory_chip", "generated-hardware/v08_memory_chip.webp"],
  [
    615,
    "v08_overclock_run_event",
    "generated-events/v08_overclock_run_event.webp",
  ],
  [
    616,
    "v08_precise_decoder",
    "generated-icebreakers/v08_precise_decoder.webp",
  ],
  [617, "v08_project_agenda", "generated-agendas/v08_project_agenda.webp"],
  [618, "v08_steady_fracter", "generated-icebreakers/v08_steady_fracter.webp"],
  [619, "v08_wall_ice", "generated-ice/v08_wall_ice.webp"],
  [620, "v08_watchdog_ice", "generated-ice/v08_watchdog_ice.webp"],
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
