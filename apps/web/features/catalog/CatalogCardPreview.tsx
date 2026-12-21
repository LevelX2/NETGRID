import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { CardView } from "../cards/CardView";
import type { DisplayVisibleCard } from "../cards/card-view-model";

export function CatalogCardPreview({
  card,
  expand,
}: {
  card: DisplayVisibleCard;
  expand?: (() => void) | undefined;
}) {
  const t = useTranslations("Catalog.sheet");
  const [shown, setShown] = useState<DisplayVisibleCard | null>(null);
  const selected = useRef<HTMLDivElement>(null);
  const switching = shown !== null && shown.instanceId !== card.instanceId;

  useLayoutEffect(() => {
    const image =
      selected.current?.querySelector<HTMLImageElement>("img.cardImage");
    if (!image) {
      setShown(null);
      return;
    }
    // Decode the very node we will show. A later selection cancels this
    // handoff, even if an earlier request finishes out of order.
    let current = true;
    void image.decode().then(
      () => {
        if (current) setShown(card);
      },
      () => {
        // CardView handles the image error with the selected card's text.
        if (current) setShown(null);
      },
    );
    return () => {
      current = false;
    };
  }, [card.instanceId]);

  return (
    <div className="catalogImagePreview" aria-busy={switching}>
      {(switching ? [shown, card] : [card]).map((face) => (
        <div
          key={face.instanceId}
          ref={face === card ? selected : undefined}
          className="catalogPreviewFace"
          inert={switching || !!expand}
          aria-hidden={face !== card}
        >
          <CardView
            card={face}
            preview
            imagePriority
            displayMode="placeholder"
          />
        </div>
      ))}
      {expand && (
        <button
          type="button"
          className="catalogPreviewExpand"
          aria-label={t("expand")}
          onClick={expand}
        />
      )}
    </div>
  );
}
