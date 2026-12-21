import { BlobReader, ZipReader } from "@zip.js/zip.js";
import { ImportFailure } from "./catalog";

const MiB = 1024 ** 2;
type Source = { size: number; read: () => Promise<Uint8Array<ArrayBuffer>> };
export type PackFiles = Map<string, Source>;

export async function openPackage(files: File[]): Promise<PackFiles> {
  const sources: PackFiles = new Map();
  let bytes = 0;
  function add(name: string, source: Source) {
    if (
      !/^(netgrid-card-image-pack\.json|mapping\.csv|images\/[a-z0-9_-]+\.(png|jpg|webp))$/.test(
        name,
      ) ||
      sources.has(name) ||
      !Number.isSafeInteger(source.size) ||
      source.size <= 0 ||
      source.size > (name.startsWith("images/") ? 50 : 2) * MiB ||
      (bytes += source.size) > 1024 * MiB
    )
      throw new ImportFailure("invalid");
    sources.set(name, source);
  }
  if (!files.length || files.length > 1000) throw new ImportFailure("invalid");
  if (files[0]!.webkitRelativePath) {
    const root = files[0]!.webkitRelativePath.split("/")[0] + "/";
    for (const file of files) {
      if (!file.webkitRelativePath.startsWith(root))
        throw new ImportFailure("invalid");
      add(file.webkitRelativePath.slice(root.length), {
        size: file.size,
        read: async () => new Uint8Array(await file.arrayBuffer()),
      });
    }
  } else {
    const zip = files[0]!;
    if (files.length !== 1 || zip.size > 512 * MiB)
      throw new ImportFailure("invalid");
    const reader = new ZipReader(new BlobReader(zip), {
      useWebWorkers: false,
      checkSignature: true,
      checkOverlappingEntry: true,
    });
    let count = 0,
      imagesFolder = false;
    for await (const entry of reader.getEntriesGenerator()) {
      if (
        ++count > 1000 ||
        entry.encrypted ||
        entry.symlink ||
        ![0, 8].includes(entry.compressionMethod!)
      )
        throw new ImportFailure("invalid");
      if (entry.directory) {
        if (
          imagesFolder ||
          entry.filename !== "images/" ||
          entry.uncompressedSize !== 0
        )
          throw new ImportFailure("invalid");
        imagesFolder = true;
        continue;
      }
      add(entry.filename, {
        size: entry.uncompressedSize,
        read: async () => {
          // Also bound the actual output of the decompressor, independently of ZIP metadata.
          const output = new Uint8Array(entry.uncompressedSize);
          let offset = 0;
          await entry.getData(
            new WritableStream<Uint8Array>({
              write(chunk) {
                output.set(chunk, offset);
                offset += chunk.length;
              },
            }),
          );
          if (offset !== output.length) throw new ImportFailure("integrity");
          return output;
        },
      });
    }
  }
  return sources;
}
