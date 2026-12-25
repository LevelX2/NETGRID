import { lstatSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const windowsReleaseAssetLimit = 2 ** 31;
export function assertWindowsReleaseAssetSize(byteSize) {
  if (
    !Number.isSafeInteger(byteSize) ||
    byteSize <= 0 ||
    byteSize >= windowsReleaseAssetLimit
  )
    throw Error("windows_release_asset_size_invalid");
}
export function checkWindowsReleaseAsset(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink())
    throw Error("windows_release_asset_invalid");
  assertWindowsReleaseAssetSize(stat.size);
  return stat.size;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const files = process.argv.slice(2);
  if (!files.length) throw Error("windows_release_asset_required");
  for (const file of files) console.log(file, checkWindowsReleaseAsset(file));
}
