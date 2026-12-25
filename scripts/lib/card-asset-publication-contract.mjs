// Fixed destination for the locally prepared, still unpublished release candidate.
// A matching header does not prove that the remote release exists or is immutable.
export const assetPublicationRepository = "LevelX2/NETGRID-Assets";
export const assetPublicationStatus = "release-candidate";
export const assetPublicationMode = "publication";
export const assetReleaseLimit = 1000;

export function isAssetPublicationTag(tag, kind) {
  return (
    ["game", "production"].includes(kind) &&
    typeof tag === "string" &&
    new RegExp("^assets-" + kind + "-[a-z0-9][a-z0-9._-]{0,80}$").test(tag) &&
    !tag.includes("..") &&
    !tag.includes("latest") &&
    !tag.endsWith(".")
  );
}

export function isAssetPublicationHeader(index, kind) {
  return (
    index?.status === assetPublicationStatus &&
    index.mode === assetPublicationMode &&
    index.previousIndex === null &&
    isAssetPublicationTag(index.releaseTag, kind)
  );
}
