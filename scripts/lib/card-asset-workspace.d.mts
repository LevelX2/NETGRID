export type WorkspaceMode = "git" | "packages" | "draft";
export type ImageResolution = {
  absolutePath: string;
  bytes: Buffer;
  sha256: string;
  byteSize: number;
  versionKey: string;
};
export type GameImageRequest = {
  logicalPath: string;
  printingId?: string;
  language?: string;
  sha256: string;
  byteSize?: number;
};
export type ProductionImageRequest = {
  sourcePath: string;
  printingId?: string;
  role?: string;
  sha256: string;
  byteSize?: number;
};
export type AssetWorkspace = {
  mode: WorkspaceMode;
  profile: "standard" | "ai" | "web" | "full";
  gameVersion: string | null;
  gameSelection: Readonly<{
    indexFile: string;
    indexSha: string;
    basis: string;
    target: string;
  }> | null;
  productionVersion: string | null;
  draftRoot: string | null;
  resolveTestImage(
    request: Required<Omit<GameImageRequest, "language">>,
  ): ImageResolution;
  resolveGameImage(request: GameImageRequest): ImageResolution;
  resolveProductionImage(request: ProductionImageRequest): ImageResolution;
  hasProductionBinding(request: ProductionImageRequest): boolean;
  productionBindingsFor(
    printingId: string,
    role?: string,
  ): Array<{
    printingId: string;
    role: string;
    sourcePath: string;
    logicalPath: string;
    sha256: string;
    byteSize: number;
    format: string;
    provenance: Record<string, unknown>;
  }>;
  draftOutputPath(relative: string): string;
};
export const workspaceConfigPath: string;
export const workspaceDraftPath: string;
export function readCardAssetWorkspace(options: {
  root: string;
}): AssetWorkspace;
export function writeCardAssetWorkspaceConfig(options: {
  root: string;
  mode: WorkspaceMode;
  profile: AssetWorkspace["profile"];
  game?: null | {
    indexFile: string;
    indexSha: string;
    basis: string;
    target: string;
  };
  production?: null | {
    indexFile: string;
    indexSha: string;
    basis: string;
    target: string;
  };
}): unknown;

export function workspaceLocalTextPath(root: string, relative: string): string;
