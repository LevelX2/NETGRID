import { useId } from "react";
export function Switch({
  label,
  checked,
  onChange,
  help,
  disabled,
  ...props
}: {
  label: string;
  checked: boolean;
  onChange(value: boolean): void;
  help?: string;
  disabled?: boolean;
  "data-testid"?: string;
}) {
  const id = useId();
  return (
    <label className="optionSwitch">
      <input
        {...props}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        aria-describedby={help ? id : undefined}
      />
      <span>
        {label}
        {help && <small id={id}>{help}</small>}
      </span>
    </label>
  );
}
