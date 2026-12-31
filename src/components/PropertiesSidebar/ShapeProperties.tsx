import { PencilLine, Radius } from "lucide-react";
import { useSelectedMeter } from "@/hooks/use-editor";
import PropertyInput from "../customUI/PropertyInput";
import { ColorField, OpacityField } from "./ColorField";
import { AngleField, PositionFields, SizeFields } from "./FrameFields";
import { FieldPair, Section } from "./Section";

const ShapeLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("shape");
  if (!selected) return null;
  const { meter, change } = selected;
  const isLine = meter.shape === "line";
  const isRect = meter.shape === "rect";

  return (
    <>
      <Section label={isLine ? "Color" : "Fill"}>
        <FieldPair>
          <ColorField
            id="shape-fill-color"
            value={isLine ? meter.strokeColor : meter.fillColor}
            onChange={(color) =>
              change(isLine ? { strokeColor: color } : { fillColor: color })
            }
          />
          <OpacityField
            id="shape-fill-opacity"
            value={isLine ? meter.strokeOpacity : meter.fillOpacity}
            onChange={(opacity) =>
              change(
                isLine ? { strokeOpacity: opacity } : { fillOpacity: opacity },
              )
            }
          />
        </FieldPair>
      </Section>
      <Section label={isLine ? "Thickness" : "Outline"}>
        {!isLine && (
          <FieldPair>
            <ColorField
              id="shape-stroke-color"
              value={meter.strokeColor}
              onChange={(strokeColor) => change({ strokeColor })}
            />
            <OpacityField
              id="shape-stroke-opacity"
              value={meter.strokeOpacity}
              onChange={(strokeOpacity) => change({ strokeOpacity })}
            />
          </FieldPair>
        )}
        <FieldPair>
          <PropertyInput
            id="shape-stroke-width"
            label={isLine ? "Thickness" : "Outline width"}
            icon={PencilLine}
            suffix="px"
            min={0}
            value={String(meter.strokeWidth)}
            onChange={(value) => change({ strokeWidth: Number(value) })}
          />
        </FieldPair>
      </Section>
      <Section label={isLine ? "Length" : "Size"}>
        {isLine ? (
          <PropertyInput
            id="shape-width"
            label="L"
            name="Length"
            min={1}
            value={String(meter.w)}
            onChange={(value) => change({ w: Number(value) })}
          />
        ) : (
          <SizeFields prefix="shape" value={meter} onChange={change} />
        )}
        {isRect && (
          <FieldPair>
            <PropertyInput
              id="shape-corner-radius"
              label="Corner radius"
              icon={Radius}
              min={0}
              value={String(meter.radius)}
              onChange={(value) => change({ radius: Number(value) })}
            />
          </FieldPair>
        )}
      </Section>
      <Section label="Position">
        <PositionFields prefix="shape" value={meter} onChange={change} />
        <FieldPair>
          <AngleField
            prefix="shape"
            value={meter.angle}
            onChange={(angle) => change({ angle })}
          />
        </FieldPair>
      </Section>
    </>
  );
};

export default ShapeLayerProperties;
