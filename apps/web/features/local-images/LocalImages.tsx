"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPackageImport } from "./package-import";
import { scanSet, type Summary } from "./catalog";
import { listPackages, readImage, type Sizes } from "./storage";
import { fullCardImageAsset } from "../cards/card-image-manifest";

type Library = {
  owner: string;
  job: ReturnType<typeof createPackageImport>;
  packages: Summary[];
  failed: boolean;
  refresh: () => void;
  reportError: () => void;
};
const Context = createContext<Library | null>(null);
export const useLibrary = () => useContext(Context);
const channelName = "netgrid-local-images";
export function LocalImages({
  owner,
  children,
}: {
  owner: string | undefined;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<{
    owner: string;
    packages: Summary[];
    failed: boolean;
  }>();
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => {
    setVersion((n) => n + 1);
    const channel = new BroadcastChannel(channelName);
    channel.postMessage("refresh");
    channel.close();
  }, []);
  const reportError = useCallback(
    () => setSnapshot((s) => (s && !s.failed ? { ...s, failed: true } : s)),
    [],
  );
  useEffect(() => {
    if (!owner) return;
    const channel = new BroadcastChannel(channelName);
    channel.onmessage = () => setVersion((n) => n + 1);
    return () => channel.close();
  }, [owner]);
  useEffect(() => {
    let active = true;
    if (owner)
      void listPackages(owner).then(
        (packages) => {
          if (active) setSnapshot({ owner, packages, failed: false });
        },
        () => {
          if (active) setSnapshot({ owner, packages: [], failed: true });
        },
      );
    return () => {
      active = false;
    };
  }, [owner, version]);
  const job = useMemo(
    () => (owner ? createPackageImport(owner, refresh) : undefined),
    [owner, refresh],
  );
  useEffect(() => job?.stop, [job]);
  const value = useMemo(
    () =>
      job && snapshot && snapshot.owner === owner
        ? { ...snapshot, job, refresh, reportError }
        : null,
    [snapshot, owner, job, refresh, reportError],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

// Only an already visible, registered card may be resolved. The server URL
// is always the NETGRID edition, even on a device with no imported package.
export function useImageUrl(src: string | undefined, size: keyof Sizes) {
  const library = useLibrary();
  const match = src?.match(
    /^\/api\/card-images\/(\d+)\?(?:[^#]*&)?source=personal(?:&|$)/,
  );
  const key = match
    ? fullCardImageAsset(Number(match[1]), "en")?.printingId
    : undefined;
  const set = key ? scanSet(key) : undefined;
  const pack = set ? library?.packages.find((p) => p.id === set.id) : undefined;
  const owner = library?.owner,
    reportError = library?.reportError;
  const [loaded, setLoaded] = useState<{ token: object; url?: string }>();
  // Never reuse a revoked object URL when switching sources or accounts.
  const token = useMemo(
    () => (pack ? { owner, revision: pack.revision, key, size } : undefined),
    [owner, pack, key, size],
  );
  useEffect(() => {
    if (!owner || !pack || !key || !token) return;
    let active = true,
      url: string | undefined;
    void readImage(owner, pack.id, key, size).then(
      (blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setLoaded({ token, url });
      },
      () => {
        if (active) {
          reportError?.();
          setLoaded({ token });
        }
      },
    );
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [owner, pack, key, size, token, reportError]);
  if (token) return loaded?.token === token ? loaded.url : undefined;
  return match ? src!.replace("source=personal", "source=netgrid") : src;
}
