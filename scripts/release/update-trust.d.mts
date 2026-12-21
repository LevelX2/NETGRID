import type { KeyLike } from "node:crypto";
export type ManifestChannel = "stable" | "beta" | "development";
export type UpdatePackage = Readonly<{
  id: "linux-x64-tar.gz" | "windows-x64-exe" | "windows-x64-msi";
  filename: string;
  platform: "linux" | "windows";
  arch: "x64";
  runtime: "node24-glibc" | "windows";
  size: number;
  sha256: string;
}>;
export type UpdateManifest = Readonly<{
  schemaVersion: 1;
  repository: "LevelX2/NETGRID";
  channel: ManifestChannel;
  version: string;
  build: number;
  commit: string;
  createdAt: string;
  changes: string;
  updateProtocol: 1;
  packages: readonly UpdatePackage[];
}>;
export const UPDATE_REPOSITORY: "LevelX2/NETGRID";
export const UPDATE_CHANNELS: readonly ManifestChannel[];
export const UPDATE_MANIFEST_MAX_BYTES: number;
export const UPDATE_MAX_PACKAGE_BYTES: number;
export function verifyUpdateManifest(input: {
  manifestBytes: Uint8Array;
  signatureBytes: Uint8Array;
  publicKeyPem: KeyLike;
  allowedChannel?: ManifestChannel;
}): UpdateManifest;
