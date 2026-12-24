import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  NetgridPathConfigError,
  resolveNetgridCardImageRoot,
  resolveNetgridCardImageImportInboxRoot,
  resolveNetgridCardImagePackBuildRoot,
  resolveNetgridCardImagePackSourceRoot,
  resolveNetgridDataRoot,
  resolveNetgridManagedCardImageRoot,
  resolveNetgridRepositoryRoot,
} from "./paths";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("NETGRID path contract", () => {
  it("discovers the repository root from a nested working directory", async () => {
    const root = await temporaryRoot();
    const nested = path.join(root, "apps", "web", "app");
    await mkdir(nested, { recursive: true });

    expect(resolveNetgridRepositoryRoot(nested)).toBe(root);
    expect(resolveNetgridDataRoot({ startDirectory: nested, env: {} })).toBe(
      path.join(root, "data"),
    );
    expect(
      resolveNetgridCardImageRoot({ startDirectory: nested, env: {} }),
    ).toBe(path.join(root, "data", "local-assets", "card-images"));
    expect(
      resolveNetgridCardImagePackSourceRoot({
        startDirectory: nested,
        env: {},
      }),
    ).toBe(
      path.join(root, "data", "local-assets", "card-image-packs", "source"),
    );
    expect(
      resolveNetgridCardImagePackBuildRoot({ startDirectory: nested, env: {} }),
    ).toBe(
      path.join(root, "data", "local-assets", "card-image-packs", "build"),
    );
    expect(
      resolveNetgridCardImageImportInboxRoot({
        startDirectory: nested,
        env: {},
      }),
    ).toBe(
      path.join(root, "data", "local-assets", "card-image-import", "inbox"),
    );
  });

  it("derives managed image paths below an explicit persistent data root", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "netgrid-data-root-"));
    temporaryDirectories.push(root);

    const repositoryRoot = await temporaryRoot();
    const env = {
      NETGRID_DATA_ROOT: ` ${root}${path.sep}discard${path.sep}.. `,
    };
    // A configured data root must win over the valid repository fallback,
    // including normalized native separators and surrounding whitespace.
    const options = { env, startDirectory: repositoryRoot };
    expect(resolveNetgridDataRoot(options)).toBe(root);
    expect(resolveNetgridCardImageRoot(options)).toBe(
      path.join(root, "card-images"),
    );
    expect(resolveNetgridManagedCardImageRoot(options)).toBe(
      path.join(root, "card-images", "managed"),
    );
    expect(resolveNetgridCardImagePackBuildRoot(options)).toBe(
      path.join(root, "card-image-packs", "build"),
    );
    expect(resolveNetgridCardImagePackSourceRoot(options)).toBe(
      path.join(root, "card-image-packs", "source"),
    );
    expect(resolveNetgridCardImageImportInboxRoot(options)).toBe(
      path.join(root, "card-image-import", "inbox"),
    );
  });

  it("rejects relative and filesystem-root targets", () => {
    expect(() =>
      resolveNetgridDataRoot({ env: { NETGRID_DATA_ROOT: "relative" } }),
    ).toThrowError(
      expect.objectContaining<Partial<NetgridPathConfigError>>({
        code: "data_root_must_be_absolute",
      }),
    );
    expect(() =>
      resolveNetgridDataRoot({
        env: { NETGRID_DATA_ROOT: path.parse(process.cwd()).root },
      }),
    ).toThrowError(
      expect.objectContaining<Partial<NetgridPathConfigError>>({
        code: "data_root_too_broad",
      }),
    );
  });

  it("fails visibly when neither configuration nor repository exists", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "netgrid-no-root-"));
    temporaryDirectories.push(root);

    expect(() => resolveNetgridRepositoryRoot(root)).toThrowError(
      expect.objectContaining<Partial<NetgridPathConfigError>>({
        code: "repository_root_not_found",
      }),
    );
  });
});

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-repo-root-"));
  temporaryDirectories.push(root);
  await mkdir(path.join(root, "data", "card-import"), { recursive: true });
  await writeFile(path.join(root, "package.json"), "{}", "utf8");
  return root;
}
