"use client";

import { useEffect, useState, type CSSProperties } from "react";
import images from "../../lib/shell-images.json";
import type { ColorScheme } from "../settings/settings-model";

function useDecodedImage(src: string | null, load: boolean) {
  const [ready, setReady] = useState<HTMLImageElement>();
  useEffect(() => {
    if (!load || !src) return;
    let active = true;
    const image = new Image();
    image.fetchPriority = src === images.world ? "high" : "low";
    image.src = src;
    void image.decode().then(
      () => {
        if (active) setReady(image);
      },
      () => {
        if (active) console.error("netgrid_background_decode_failed", { src });
      },
    );
    return () => {
      active = false;
    };
  }, [src, load]);

  // Keep the decoded image alive across the transition from setup to match.
  return src && ready?.getAttribute("src") === src ? `url("${src}")` : "none";
}

export function useShellBackgrounds({
  world,
  board,
  settingsReady,
}: {
  world: boolean;
  board: ColorScheme | null;
  settingsReady: boolean;
}): CSSProperties {
  const worldImage = useDecodedImage(world ? images.world : null, world);
  const boardImage = useDecodedImage(board && images[board], settingsReady);
  return {
    "--world-image": worldImage,
    "--board-image": boardImage,
  } as CSSProperties;
}
