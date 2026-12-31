import { Blend } from "lucide-react";
import PropertyInput from "../customUI/PropertyInput";

/** Color picker showing the hex value. Clicking anywhere on it opens it. */
export const ColorField: React.FC<{
  id: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ id, value, onChange }) => (
  <label
    htmlFor={id}
    className="field cursor-pointer gap-2 pl-2.5 pr-1 text-xs touch:text-base"
  >
    <input
      id={id}
      type="color"
      aria-label={`Color ${value.toUpperCase()}`}
      className="swatch"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
    <span className="truncate">{value.toUpperCase()}</span>
  </label>
);

/** Opacity from 0 to 1, shown as a percentage. */
export const OpacityField: React.FC<{
  id: string;
  value: number;
  onChange: (value: number) => void;
}> = ({ id, value, onChange }) => (
  <PropertyInput
    id={id}
    label="Opacity"
    min={0}
    max={100}
    icon={Blend}
    suffix="%"
    value={String(Math.round(value * 100))}
    onChange={(percent) => onChange(Number(percent) / 100)}
  />
);
