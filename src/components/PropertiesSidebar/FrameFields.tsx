import { RotateCw } from "lucide-react";
import PropertyInput from "../customUI/PropertyInput";
import { FieldPair } from "./Section";

/** A meter's position, for the "Position" section. */
export const PositionFields: React.FC<{
  prefix: string;
  value: { x: number; y: number };
  onChange: (value: { x: number } | { y: number }) => void;
}> = ({ prefix, value, onChange }) => (
  <FieldPair>
    <PropertyInput
      id={`${prefix}-x`}
      label="X"
      value={String(value.x)}
      onChange={(x) => onChange({ x: Number(x) })}
    />
    <PropertyInput
      id={`${prefix}-y`}
      label="Y"
      value={String(value.y)}
      onChange={(y) => onChange({ y: Number(y) })}
    />
  </FieldPair>
);

/** Width and height, at least 1. */
export const SizeFields: React.FC<{
  prefix: string;
  value: { w: number; h: number };
  onChange: (value: { w: number } | { h: number }) => void;
}> = ({ prefix, value, onChange }) => (
  <FieldPair>
    <PropertyInput
      id={`${prefix}-width`}
      label="W"
      name="Width"
      min={1}
      value={String(value.w)}
      onChange={(w) => onChange({ w: Number(w) })}
    />
    <PropertyInput
      id={`${prefix}-height`}
      label="H"
      name="Height"
      min={1}
      value={String(value.h)}
      onChange={(h) => onChange({ h: Number(h) })}
    />
  </FieldPair>
);

/** Rotation in degrees. */
export const AngleField: React.FC<{
  prefix: string;
  value: number;
  onChange: (angle: number) => void;
}> = ({ prefix, value, onChange }) => (
  <PropertyInput
    id={`${prefix}-rotation`}
    label="Rotation"
    icon={RotateCw}
    suffix="°"
    value={String(value)}
    onChange={(angle) => onChange(Number(angle))}
  />
);
