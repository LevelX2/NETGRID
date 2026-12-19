"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { deckIconFor, deckIconIds, type DeckIconId } from "@netgrid/shared";
import {
  type LucideIcon,
  Check,
  X,
  Dices,
  Pencil,
  Power,
  WandSparkles,
  Disc3,
  FlaskConical,
  Ban,
  DoorOpen,
  Rocket,
  Castle,
  ScanFace,
  Bandage,
  Scissors,
  Vault,
  Gauge,
  MapPinned,
  Network,
  Factory,
  Crosshair,
  Route,
  Siren,
  HandCoins,
  Crown,
  Layers,
  MoonStar,
  LockKeyhole,
  Eye,
  Zap,
  Wallet,
  Store,
  Ghost,
  Pickaxe,
  CopyCheck,
  TrafficCone,
  Drama,
  Beer,
  Shell,
  Diamond,
  Biohazard,
  DoorClosed,
  TrainFront,
  Shuffle,
  Drill,
  Swords,
  Boxes,
  Flag,
  Fan,
  VenetianMask,
  Eraser,
  Globe,
  RadioTower,
  ShieldHalf,
  Pill,
  Stethoscope,
  Megaphone,
  ShieldCheck,
  SignpostBig,
  Newspaper,
  BookOpenCheck,
  Wrench,
  TimerOff,
  BrickWall,
  BrainCircuit,
  Handshake,
  Tags,
  Bot,
  KeyRound,
  ScanEye,
  Target,
  Bomb,
  Shovel,
  Forklift,
  Orbit,
  HeartCrack,
  Skull,
  Binary,
  Bug,
  CalendarX,
  OctagonAlert,
  HeartPulse,
  Tag,
  Hash,
  Car,
  AlarmSmoke,
  Dog,
  PlugZap,
  Hammer,
  Truck,
  Droplets,
  Waves,
  Music,
  Blinds,
  AudioLines,
  AlignStartVertical,
  GalleryVerticalEnd,
  PillBottle,
  BellRing,
  Unplug,
  Torus,
  Landmark,
  Building2,
  ServerOff,
  UsersRound,
  Infinity,
  RefreshCw,
  Repeat2,
  Activity,
  Hourglass,
  Snowflake,
  Puzzle,
  ScanSearch,
  Axe,
  Sun,
  Link2,
  Fence,
  PanelsTopLeft,
  Columns3,
  Tornado,
  Mountain,
  TowerControl,
  Shield,
  Gift,
  PackageSearch,
  VolumeX,
  ListChecks,
  GalleryVertical,
  Archive,
  TrainFrontTunnel,
  DoorClosedLocked,
  FlameKindling,
  ShieldEllipsis,
  Cog,
  GraduationCap,
  BatteryCharging,
  SatelliteDish,
  Cpu,
  Radio,
  Microscope,
  BadgeCheck,
  Flame,
  BringToFront,
} from "lucide-react";
import { runtimeRandomId } from "../../lib/runtime-id";

const motifs = {
  Power,
  WandSparkles,
  Disc3,
  FlaskConical,
  Ban,
  DoorOpen,
  Rocket,
  Castle,
  ScanFace,
  Bandage,
  Scissors,
  Vault,
  Gauge,
  MapPinned,
  Network,
  Factory,
  Crosshair,
  Route,
  Siren,
  HandCoins,
  Crown,
  Layers,
  MoonStar,
  LockKeyhole,
  Eye,
  Zap,
  Wallet,
  Store,
  Ghost,
  Pickaxe,
  CopyCheck,
  TrafficCone,
  Drama,
  Beer,
  Shell,
  Diamond,
  Biohazard,
  DoorClosed,
  TrainFront,
  Shuffle,
  Drill,
  Swords,
  Boxes,
  Flag,
  Fan,
  VenetianMask,
  Eraser,
  Globe,
  RadioTower,
  ShieldHalf,
  Pill,
  Stethoscope,
  Megaphone,
  ShieldCheck,
  SignpostBig,
  Newspaper,
  BookOpenCheck,
  Wrench,
  TimerOff,
  BrickWall,
  BrainCircuit,
  Handshake,
  Tags,
  Bot,
  KeyRound,
  ScanEye,
  Target,
  Bomb,
  Shovel,
  Forklift,
  Orbit,
  HeartCrack,
  Skull,
  Binary,
  Bug,
  CalendarX,
  OctagonAlert,
  HeartPulse,
  Tag,
  Hash,
  Car,
  AlarmSmoke,
  Dog,
  PlugZap,
  Hammer,
  Truck,
  Droplets,
  Waves,
  Music,
  Blinds,
  AudioLines,
  AlignStartVertical,
  GalleryVerticalEnd,
  PillBottle,
  BellRing,
  Unplug,
  Torus,
  Landmark,
  Building2,
  ServerOff,
  UsersRound,
  Infinity,
  RefreshCw,
  Repeat2,
  Activity,
  Hourglass,
  Snowflake,
  Puzzle,
  ScanSearch,
  Axe,
  Sun,
  Link2,
  Fence,
  PanelsTopLeft,
  Columns3,
  Tornado,
  Mountain,
  TowerControl,
  Shield,
  Gift,
  PackageSearch,
  VolumeX,
  ListChecks,
  GalleryVertical,
  Archive,
  TrainFrontTunnel,
  DoorClosedLocked,
  FlameKindling,
  ShieldEllipsis,
  Cog,
  GraduationCap,
  BatteryCharging,
  SatelliteDish,
  Cpu,
  Radio,
  Microscope,
  BadgeCheck,
  Flame,
  BringToFront,
} satisfies Record<DeckIconId, LucideIcon>;

export function DeckIcon({ id }: { id: DeckIconId }) {
  const Motif = motifs[id];
  return (
    <span
      aria-hidden="true"
      className="deckIcon"
      data-deck-icon={id}
      data-tone={deckIconIds.indexOf(id) % 8}
    >
      <Motif size={18} strokeWidth={2.15} />
    </span>
  );
}

export function DeckIconPicker({
  id,
  name,
  onChange,
}: {
  id: DeckIconId;
  name: string;
  onChange: (value: DeckIconId) => void;
}) {
  const t = useTranslations("Decks.icons");
  const dialog = useRef<HTMLDialogElement>(null);
  const group = useId();
  const [chosen, setChosen] = useState(id);
  const [open, setOpen] = useState(false);
  const reveal = () =>
    requestAnimationFrame(() => {
      const el =
        dialog.current?.querySelector<HTMLInputElement>("input:checked");
      el?.focus({ preventScroll: true });
      el?.closest("label")?.scrollIntoView({ block: "nearest" });
    });
  function show() {
    setChosen(id);
    setOpen(true);
    dialog.current?.showModal();
    reveal();
  }
  function randomize() {
    const next = deckIconFor(runtimeRandomId());
    setChosen(
      next === chosen
        ? deckIconIds[(deckIconIds.indexOf(next) + 1) % deckIconIds.length]!
        : next,
    );
    reveal();
  }
  return (
    <>
      <button
        type="button"
        className="button deckIconTrigger"
        aria-label={t("choose")}
        title={t("choose")}
        aria-haspopup="dialog"
        onClick={show}
      >
        <DeckIcon id={id} />
        <Pencil size={13} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className="deckIconDialog"
        aria-labelledby={group + "-title"}
        onClose={() => setOpen(false)}
      >
        {open && (
          <>
            <div className="deckIconHeader">
              <DeckIcon id={chosen} />
              <div>
                <h3 id={group + "-title"}>{t("choose")}</h3>
                <span>{name}</span>
              </div>
              <button
                className="button iconOnly"
                type="button"
                aria-label={t("close")}
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <p>{t("hint")}</p>
            <div
              className="deckIconGallery"
              role="radiogroup"
              aria-label={t("choose")}
            >
              {deckIconIds.map((icon) => (
                <label key={icon} title={t(`motifs.${icon}`)}>
                  <input
                    type="radio"
                    name={group}
                    aria-label={t(`motifs.${icon}`)}
                    checked={icon === chosen}
                    onChange={() => setChosen(icon)}
                  />
                  <DeckIcon id={icon} />
                  {icon === chosen && <Check size={13} aria-hidden="true" />}
                </label>
              ))}
            </div>
            <div className="deckIconFooter">
              <button type="button" className="button" onClick={randomize}>
                <Dices size={16} aria-hidden="true" />
                {t("random")}
              </button>
              <span aria-live="polite">{t(`motifs.${chosen}`)}</span>
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  if (chosen !== id) onChange(chosen);
                  dialog.current?.close();
                }}
              >
                {t("apply")}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
