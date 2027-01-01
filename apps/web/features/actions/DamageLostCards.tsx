import { ZoomIn } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { CardDefinitionId } from "@netgrid/shared";

import type { DamageImpactCue } from "../../app/action-cues";
import { DialogCloseButton } from "../app-shell/DialogCloseButton";
import { CardImage } from "../cards/card-image-service";
import {
  useCardDisplayTextResolver,
  usePreferredCardImageSource,
} from "../cards/card-display-settings";

export function DamageLostCards({ cue }: { cue: DamageImpactCue }) {
  const t = useTranslations("Actions.damage");
  if (cue.viewerSide !== "runner" || cue.flatline || !cue.amount || !cue.lostCards?.length)
    return null;

  return (
    <div className="damageLostCards">
      <strong>{t("lostCards")}</strong>
      <div className="damageLostRow">
        {cue.lostCards.map((id, index) => (
          <LostCard key={index} id={id} />
        ))}
      </div>
    </div>
  );
}

function LostCard({ id }: { id: CardDefinitionId }) {
  const t = useTranslations("Catalog.sheet");
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const { src } = usePreferredCardImageSource(id);
  const displayText = useCardDisplayTextResolver();
  const { title } = displayText(id);

  return (
    <>
      <button
        type="button"
        className="damageLostCard"
        aria-haspopup="dialog"
        aria-label={`${title} · ${t("expand")}`}
        onClick={() => {
          setExpanded(true);
          dialog.current!.showModal();
        }}
      >
        <span className="damageLostArt">
          <CardImage src={src} variant="thumb" decorative />
          <ZoomIn size={16} aria-hidden="true" />
        </span>
        {title}
      </button>
      <dialog
        ref={dialog}
        className="damageCardZoom"
        aria-label={title}
        onClose={() => setExpanded(false)}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current!.close();
        }}
      >
        <div>
          <strong>{title}</strong>
          <DialogCloseButton label={t("close")} onDismiss={() => dialog.current!.close()} />
        </div>
        {expanded && <CardImage src={src} variant="full" priority alt={title} />}
      </dialog>
    </>
  );
}
