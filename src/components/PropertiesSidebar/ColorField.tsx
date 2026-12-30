import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Blend } from "lucide-react";
import PropertyInput from "../customUI/PropertyInput";

/** Color picker showing the hex value. */
export const ColorField: React.FC<{
  id: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ id, value, onChange }) => (
  <div className="flex items-center rounded-md border border-input pl-2 w-24">
    <Input
      id={id}
      type="color"
      className="w-8 h-8 border-none shadow-none pl-0 mx-0 mb-0.5 focus-visible:ring-transparent"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
    <Label className="text-xs mb-0.5 pl-0">{value.toUpperCase()}</Label>
  </div>
);

/** Opacity from 0 to 1, shown as a percentage. */
export const OpacityField: React.FC<{
  id: string;
  value: number;
  onChange: (value: number) => void;
}> = ({ id, value, onChange }) => (
  <div className="relative flex items-center">
    <PropertyInput
      id={id}
      label="Opacity"
      min={0}
      max={100}
      icon={Blend}
      value={String(Math.round(value * 100))}
      onChange={(percent) => onChange(Number(percent) / 100)}
    />
    <span className="absolute right-2 text-gray-500">%</span>
  </div>
);
