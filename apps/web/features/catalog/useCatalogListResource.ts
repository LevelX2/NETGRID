"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { CatalogCardList, CatalogPresentationCard } from "./catalog-types";
import { createCatalogListResource } from "./catalog-list-resource";

export function useCatalogListResource<Data extends CatalogCardList<unknown>>(
  url: string,
  enabled: boolean,
  validate?: (data: Data) => boolean,
) {
  const owner = useRef<{
    url: string;
    validate: typeof validate;
    resource: ReturnType<typeof createCatalogListResource<Data>>;
  } | null>(null);
  if (
    !owner.current ||
    owner.current.url !== url ||
    owner.current.validate !== validate
  ) {
    owner.current = {
      url,
      validate,
      resource: createCatalogListResource(url, validate),
    };
  }
  const resource = owner.current.resource;
  const result = useSyncExternalStore(
    resource.subscribe,
    resource.getSnapshot,
    resource.getInitialSnapshot,
  );
  useEffect(() => {
    if (!enabled) return;
    // Strict Mode can dispose the first mount in this same turn. Avoid
    // dispatching a request for a resource that already lost its owner.
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) resource.start();
    });
    return () => {
      mounted = false;
      resource.stop();
    };
  }, [enabled, resource]);
  return useMemo(
    () => ({
      ...result,
      retry: () => owner.current?.resource === resource && resource.retry(),
    }),
    [resource, result],
  );
}

export function useCatalogPresentationIndex() {
  return useCatalogListResource<CatalogCardList<CatalogPresentationCard>>(
    "/api/cards/catalog/presentation",
    true,
  );
}
