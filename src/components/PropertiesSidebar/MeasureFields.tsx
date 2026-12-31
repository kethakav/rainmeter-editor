import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import PropertyInput from "../customUI/PropertyInput";
import { Hint } from "./Section";

/** A dropdown filling the panel's width. */
export const SelectField: React.FC<{
  id: string;
  /** For screen readers; the section's heading says what it is. */
  label: string;
  value: string | undefined;
  options: readonly { id: string; label: string }[];
  onChange: (id: string) => void;
}> = ({ id, label, value, options, onChange }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger id={id} aria-label={label}>
      <SelectValue placeholder={`Select ${label}`} />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.id} value={option.id}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

/** Network speed that counts as 100%. */
export const MaxSpeedField: React.FC<{
  value: number;
  onChange: (value: number) => void;
}> = ({ value, onChange }) => (
  <>
    <PropertyInput
      id="measure-max-speed"
      label="Full at"
      suffix="Mbps"
      min={1}
      value={String(value)}
      onChange={(speed) => onChange(Number(speed))}
    />
    <Hint>Your connection&apos;s top speed. Faster traffic shows as full.</Hint>
  </>
);
