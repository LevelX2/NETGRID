import path from "node:path";
import { pathToFileURL } from "node:url";

// Keep Actions credentials out of the product, publication verifier and all
// download requests. Only the metadata reader receives this transport.
const api = "https://api.github.com/repos/LevelX2/NETGRID-Assets";
export function actionsMetadataFetch(token, fetcher = globalThis.fetch) {
  if (!token || /\s/.test(token))
    throw Error("ci_asset_metadata_token_required");
  return async (url, options) => {
    const target = new URL(url);
    if (
      target.href !== url ||
      (url !== api && !url.startsWith(api + "/")) ||
      options.method !== "GET" ||
      options.redirect !== "manual" ||
      options.credentials !== "omit" ||
      options.headers.Accept !== "application/vnd.github+json"
    )
      throw Error("ci_asset_metadata_request_invalid");
    const response = await fetcher(url, {
      ...options,
      headers: { ...options.headers, Authorization: "Bearer " + token },
    });
    if (url === api && response.status === 200) {
      const limit = response.headers.get("x-ratelimit-limit");
      if (/^[0-9]{1,14}$/.test(limit ?? ""))
        process.stderr.write(
          "NETGRID_ASSET_METADATA x-ratelimit-limit=" + limit + "\n",
        );
    }
    return response;
  };
}

async function run([operation, ...args]) {
  const fetchMetadata = actionsMetadataFetch(
    process.env.NETGRID_ASSET_METADATA_TOKEN,
  );
  if (operation === "delivery") {
    const { main } = await import("./card-asset-delivery.mjs");
    await main(args, fetchMetadata, { revalidateProduction: true });
  } else if (operation === "index") {
    // In the Linux build use the actual exported source, just like the offline CLI.
    const { main } = await import(
      pathToFileURL(path.resolve("scripts/linux/prepare-game-index.mjs")).href
    );
    await main(args, fetchMetadata);
  } else throw Error("ci_asset_operation_invalid");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  run(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
