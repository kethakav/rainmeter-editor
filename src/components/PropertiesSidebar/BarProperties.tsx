import { useSelectedMeter } from "@/hooks/use-editor";
import { BAR_MEASURES, findBarMeasure } from "@/services/measures";
import { ColorField, OpacityField } from "./ColorField";
import { PositionFields, SizeFields } from "./FrameFields";
import { MaxSpeedField, SelectField } from "./MeasureFields";
import { FieldPair, Section } from "./Section";

// Rainmeter's BarOrientation and Flip, as one choice.
const DIRECTIONS = [
  {
    id: "right",
    label: "Left to right",
    orientation: "horizontal",
    flip: false,
  },
  { id: "left", label: "Right to left", orientation: "horizontal", flip: true },
  { id: "up", label: "Bottom to top", orientation: "vertical", flip: false },
  { id: "down", label: "Top to bottom", orientation: "vertical", flip: true },
] as const;

const BarLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("bar");
  if (!selected) return null;
  const { layer, meter: bar, change, setMeasure } = selected;

  const direction = DIRECTIONS.find(
    (d) => d.orientation === bar.orientation && d.flip === bar.flip,
  )!;

  return (
    <>
      <Section label="Shows">
        <SelectField
          id="bar-measure"
          label="Bar measure"
          value={layer.measure}
          options={BAR_MEASURES}
          onChange={setMeasure}
        />
        {findBarMeasure(layer.measure)?.category === "net" && (
          <MaxSpeedField
            value={bar.maxSpeed}
            onChange={(maxSpeed) => change({ maxSpeed })}
          />
        )}
      </Section>
      <Section label="Fills">
        <SelectField
          id="bar-direction"
          label="Fill direction"
          value={direction.id}
          options={DIRECTIONS}
          onChange={(id) => {
            const { orientation, flip } = DIRECTIONS.find((d) => d.id === id)!;
            change({ orientation, flip });
          }}
        />
      </Section>
      <Section label="Bar color">
        <FieldPair>
          <ColorField
            id="bar-foreground-color"
            value={bar.barColor}
            onChange={(barColor) => change({ barColor })}
          />
          <OpacityField
            id="bar-foreground-opacity"
            value={bar.barOpacity}
            onChange={(barOpacity) => change({ barOpacity })}
          />
        </FieldPair>
      </Section>
      <Section label="Background color">
        <FieldPair>
          <ColorField
            id="bar-background-color"
            value={bar.solidColor}
            onChange={(solidColor) => change({ solidColor })}
          />
          <OpacityField
            id="bar-background-opacity"
            value={bar.solidOpacity}
            onChange={(solidOpacity) => change({ solidOpacity })}
          />
        </FieldPair>
      </Section>
      <Section label="Size">
        <SizeFields prefix="bar" value={bar} onChange={change} />
      </Section>
      <Section label="Position">
        <PositionFields prefix="bar" value={bar} onChange={change} />
      </Section>
    </>
  );
};

export default BarLayerProperties;
