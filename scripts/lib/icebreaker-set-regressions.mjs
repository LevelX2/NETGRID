// Reviewed Icebreaker inventories of completed sets. Extend this list when a
// further set is completed; active publication alone does not mean completion.
// These IDs are required members, never an upper bound on the growing pool.
export const ICEBREAKER_SET_REGRESSIONS = [
  {
    setId: "originalset-v1",
    cardDefinitionIds: [
      214, 217, 218, 219, 226, 227, 228, 230, 231, 232, 233, 235, 239, 242, 243,
      248, 249, 251, 252, 259, 264, 265, 266, 267, 268, 272, 278, 282, 284, 285,
      286,
    ],
  },
  {
    setId: "proteus",
    cardDefinitionIds: [137, 138, 139, 140, 141, 145, 146, 150, 151, 153, 158],
  },
  {
    setId: "classic",
    cardDefinitionIds: [31, 32, 33, 34, 35],
  },
  {
    setId: "maintenance-window",
    cardDefinitionIds: [
      629, 630, 631, 660, 664, 665, 710, 711, 712, 1219, 1220, 1225, 1322,
    ],
  },
];

export function checkIcebreakerSet(
  { setId, cardDefinitionIds },
  activeDefinitionsById,
  setIdsForDefinitionId,
) {
  const failures = [];
  for (const cardDefinitionId of cardDefinitionIds) {
    const definition = activeDefinitionsById[cardDefinitionId];
    if (
      !definition ||
      definition.type !== "program" ||
      !definition.subtypes?.includes("icebreaker")
    ) {
      failures.push(
        `${setId}: erwarteter Icebreaker ${cardDefinitionId} fehlt im aktiven Pool`,
      );
      continue;
    }
    if (!setIdsForDefinitionId(cardDefinitionId)?.includes(setId))
      failures.push(
        `${setId}: Icebreaker ${cardDefinitionId} ist dem Set nicht zugeordnet`,
      );
  }
  return failures;
}
