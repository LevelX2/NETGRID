import { X } from "lucide-react";
import type { Ref } from "react";

export function DialogCloseButton({
  label,
  onDismiss,
  buttonRef,
  className = "",
  disabled,
}: {
  label: string;
  onDismiss(): void;
  buttonRef?: Ref<HTMLButtonElement>;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={("button iconOnly " + className).trim()}
      aria-label={label}
      title={label}
      aria-keyshortcuts="Escape"
      disabled={disabled}
      onClick={onDismiss}
    >
      <X size={18} aria-hidden="true" />
    </button>
  );
}
