import type { CatalogRarityCode, CatalogSide } from "@netgrid/catalog";
import type { CardDefinitionId } from "@netgrid/shared";

export type SealedSetId =
  | "originalset-v1"
  | "proteus"
  | "classic"
  | "maintenance-window"
  | "chrysalid-matrix"
  | "repeat-intrusion-patterns";

export type SealedSlot = Readonly<{
  side: CatalogSide;
  rarity: CatalogRarityCode;
  count: number;
}>;
export type BoosterPattern = Readonly<{
  id: string;
  slots: readonly SealedSlot[];
}>;
export type BoosterProfile = Readonly<{
  setId: SealedSetId;
  revision: "v1";
  cardsPerPack: number;
  patterns: readonly BoosterPattern[];
  /** A v1 print profile binds exact group sizes; future pools need review. */
  groupSizes: readonly SealedSlot[];
  excludedCardIds: readonly CardDefinitionId[];
}>;

function slots(
  corp: readonly number[],
  runner: readonly number[],
): SealedSlot[] {
  const rarities = ["vital", "common", "uncommon", "rare"] as const;
  return (["corp", "runner"] as const).flatMap((side) =>
    rarities.flatMap((rarity, index) => {
      const count = (side === "corp" ? corp : runner)[index]!;
      return count ? [{ side, rarity, count }] : [];
    }),
  );
}

const regularPatterns = [
  { id: "corp-majority", slots: slots([0, 5, 2, 1], [0, 5, 2, 0]) },
  { id: "runner-majority", slots: slots([0, 5, 2, 0], [0, 5, 2, 1]) },
] as const;

export const SEALED_BOOSTER_PROFILES: readonly BoosterProfile[] = [
  {
    setId: "originalset-v1",
    revision: "v1",
    cardsPerPack: 15,
    patterns: [
      { id: "A", slots: slots([1, 4, 3, 0], [1, 3, 2, 1]) },
      { id: "B", slots: slots([1, 3, 2, 1], [1, 4, 3, 0]) },
      { id: "C", slots: slots([1, 4, 2, 0], [1, 3, 3, 1]) },
      { id: "D", slots: slots([1, 3, 3, 1], [1, 4, 2, 0]) },
    ],
    groupSizes: slots([22, 44, 66, 55], [22, 44, 66, 55]),
    excludedCardIds: [],
  },
  {
    setId: "proteus",
    revision: "v1",
    cardsPerPack: 15,
    patterns: regularPatterns,
    groupSizes: slots([0, 33, 22, 22], [0, 33, 22, 22]),
    excludedCardIds: [],
  },
  {
    setId: "classic",
    revision: "v1",
    cardsPerPack: 8,
    patterns: [{ id: "balanced", slots: slots([0, 3, 0, 1], [0, 3, 0, 1]) }],
    groupSizes: slots([0, 13, 0, 13], [0, 13, 0, 13]),
    excludedCardIds: [57, 58],
  },
  {
    setId: "maintenance-window",
    revision: "v1",
    cardsPerPack: 15,
    patterns: regularPatterns,
    groupSizes: slots([0, 33, 22, 28], [0, 33, 23, 27]),
    excludedCardIds: [],
  },
  {
    setId: "chrysalid-matrix",
    revision: "v1",
    cardsPerPack: 15,
    patterns: regularPatterns,
    groupSizes: slots([0, 14, 12, 11], [0, 14, 12, 11]),
    excludedCardIds: [],
  },
  {
    setId: "repeat-intrusion-patterns",
    revision: "v1",
    cardsPerPack: 15,
    patterns: regularPatterns,
    groupSizes: slots([0, 29, 24, 24], [0, 33, 22, 22]),
    excludedCardIds: [],
  },
];

export type VitalRole =
  | "agenda-2"
  | "agenda-3"
  | "wall"
  | "code-gate"
  | "sentry";
export type VitalRoleProfile = Readonly<{
  role: VitalRole;
  count: number;
  candidateIds: readonly CardDefinitionId[];
  /** A title occurs at most once in a participant's extra pack. */
  maxCopies: 1;
}>;
export type VitalCardProfile = Readonly<{
  id: "original-vital" | "extended-vital";
  revision: "v1";
  setIds: readonly SealedSetId[];
  roles: readonly VitalRoleProfile[];
  /** Digest of reviewed rules fingerprints, not presentation text. */
  auditedRulesFingerprint: string;
}>;
function roles(
  agendas2: number[],
  agendas3: number[],
  wall: number[],
  gate: number[],
  sentry: number[],
): VitalRoleProfile[] {
  return [
    { role: "agenda-2", count: 6, candidateIds: agendas2, maxCopies: 1 },
    { role: "agenda-3", count: 2, candidateIds: agendas3, maxCopies: 1 },
    { role: "wall", count: 2, candidateIds: wall, maxCopies: 1 },
    { role: "code-gate", count: 2, candidateIds: gate, maxCopies: 1 },
    { role: "sentry", count: 2, candidateIds: sentry, maxCopies: 1 },
  ];
}

/** Curated, typed-ability verified cards; role definitions do not change Rarity. */
export const SEALED_VITAL_PROFILES: readonly VitalCardProfile[] = [
  {
    id: "original-vital",
    auditedRulesFingerprint:
      "ccff1543ee851bdaa4ddfde0cbed7d83e341ad6a96ff172a2af864c9becc11fd",
    revision: "v1",
    setIds: ["originalset-v1"],
    roles: roles(
      [404, 405, 406, 409, 418, 419, 421, 425],
      [407, 408, 411, 416, 417, 420, 423, 424, 427],
      [243, 248, 259, 265, 286],
      [226, 228, 264, 285],
      [252, 266, 272],
    ),
  },
  {
    id: "extended-vital",
    auditedRulesFingerprint:
      "1cb0f951b39be68b8867fa17e6e06cf7c84ac3c1f9a289894ac74d262132e37a",
    revision: "v1",
    setIds: ["maintenance-window", "repeat-intrusion-patterns"],
    roles: roles(
      [
        638, 646, 656, 667, 697, 1243, 1246, 1101, 1102, 1103, 1104, 1105, 1109,
        1110,
      ],
      [702, 724, 1106, 1107, 1108],
      [630, 710],
      [629, 711, 1219, 1225],
      [631, 660, 712],
    ),
  },
];
