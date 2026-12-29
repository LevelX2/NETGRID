"use client";

import { useEffect, useRef } from "react";
import { audioContext } from "../../lib/audio";
import { clampAudioVolume } from "../../lib/audio-assets";
import { menuMusicInput } from "../../lib/audio-mix";

export function useMenuMusic(enabled: boolean, volume: number) {
  const audible = enabled && volume > 0;
  const level = useRef(0);
  const gain = useRef<GainNode | null>(null);

  useEffect(() => {
    level.current = clampAudioVolume(volume);
    const node = gain.current;
    if (node)
      node.gain.setTargetAtTime(document.hidden ? 0 : level.current, node.context.currentTime, 0.02);
  }, [volume]);

  useEffect(() => {
    if (!audible) return;
    const controller = new AbortController();
    const { signal } = controller;
    let source: AudioBufferSourceNode | undefined;
    let started = false;

    async function start() {
      if (started || document.hidden) return;
      started = true;
      try {
        const context = audioContext();
        if (!context) throw new Error("AUDIO_CONTEXT_UNAVAILABLE");
        const response = await fetch("/audio/netgrid/beyond-the-firewall.ogg", {
          signal,
        });
        if (!response.ok) throw new Error("HTTP_" + response.status);
        const buffer = await context.decodeAudioData(
          await response.arrayBuffer(),
        );
        if (signal.aborted) return;
        const node = context.createGain();
        gain.current = node;
        node.gain.setValueAtTime(0, context.currentTime);
        node.gain.setTargetAtTime(document.hidden ? 0 : level.current, context.currentTime, 0.05);
        node.connect(menuMusicInput(context));
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(node);
        source.onended = () => {
          source?.disconnect();
          node.disconnect();
        };
        source.start();
      } catch (error) {
        if (!signal.aborted) console.error("MENU_MUSIC_PLAYBACK_FAILED", error);
      }
    }

    function visibility() {
      const node = gain.current;
      if (node)
        node.gain.setTargetAtTime(
          document.hidden ? 0 : level.current,
          node.context.currentTime,
          0.02,
        );
    }

    document.addEventListener("visibilitychange", visibility, { signal });
    window.addEventListener("click", start, { signal });
    window.addEventListener("keydown", start, { signal });
    if (navigator.userActivation?.hasBeenActive) void start();
    return () => {
      controller.abort();
      const node = gain.current;
      gain.current = null;
      if (!node || !source) return;
      const now = node.context.currentTime;
      node.gain.setTargetAtTime(0, now, 0.032);
      source.stop(now + 0.2);
    };
  }, [audible]);
}
