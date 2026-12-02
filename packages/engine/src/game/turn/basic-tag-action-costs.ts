const removeTag = Object.freeze({ clicks: 1, credits: 2 });
const trashResource = Object.freeze({ clicks: 1, credits: 2 });

/** Public base-rule costs, shared with the actual action builders. A quote of
 * these prices never certifies a future action, target or available click. */
export function basicTagActionCosts() {
  return { removeTag: { ...removeTag }, trashResource: { ...trashResource } };
}
