import { CircleArrowOutUpRight, RotateCw } from "lucide-react";
import { useSelectedMeter } from "@/hooks/use-editor";
import {
  CATEGORY_NAMES,
  ROTATOR_MEASURES,
  measuresIn,
} from "@/services/measures";
import PropertyInput from "../customUI/PropertyInput";
import { PositionFields } from "./FrameFields";
import { ChangeImageButton } from "./ImageProperties";
import { MaxSpeedField, SelectField } from "./MeasureFields";
import { FieldPair, Hint, Section } from "./Section";

/** What choosing a measure type selects. */
const FIRST_MEASURE: Record<string, string> = {
  time: "rotator-time-second",
  cpu: "rotator-cpu-average",
  ram: "rotator-ram-usage",
  net: "rotator-net-download",
  disk: "rotator-disk-c-usage",
};

const MEASURE_TYPES = (["time", "cpu", "ram", "net", "disk"] as const).map(
  (id) => ({ id, label: CATEGORY_NAMES[id] }),
);

const RotatorLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("rotator");
  if (!selected) return null;
  const { layer, meter, change, setMeasure } = selected;
  const category =
    ROTATOR_MEASURES.find((m) => m.id === layer.measure)?.category ?? "time";

  return (
    <>
      <Section label="Shows">
        <SelectField
          id="measure-select"
          label="Measure type"
          value={category}
          options={MEASURE_TYPES}
          onChange={(type) => setMeasure(FIRST_MEASURE[type])}
        />
        <SelectField
          id="category-select"
          label={`${CATEGORY_NAMES[category]} measure`}
          value={layer.measure}
          options={measuresIn(ROTATOR_MEASURES, category)}
          onChange={setMeasure}
        />
        {category === "net" && (
          <MaxSpeedField
            value={meter.maxSpeed}
            onChange={(maxSpeed) => change({ maxSpeed })}
          />
        )}
      </Section>
      <Section label="Picture">
        <ChangeImageButton label="Change image" />
      </Section>
      <Section label="Turns">
        <FieldPair>
          <PropertyInput
            id="rotator-start-angle"
            label="Start angle"
            icon={CircleArrowOutUpRight}
            suffix="°"
            value={String(meter.startAngle)}
            onChange={(value) => change({ startAngle: Number(value) })}
          />
          <PropertyInput
            id="rotator-rotation-angle"
            label="Rotation angle"
            icon={RotateCw}
            suffix="°"
            value={String(meter.rotationAngle)}
            onChange={(value) => change({ rotationAngle: Number(value) })}
          />
        </FieldPair>
        <Hint>Where it starts, and how far it turns.</Hint>
      </Section>
      <Section label="Pivot point">
        <FieldPair>
          <PropertyInput
            id="rotator-offset-x"
            label="X"
            name="Pivot X"
            value={String(meter.offsetX)}
            onChange={(value) => change({ offsetX: Number(value) })}
          />
          <PropertyInput
            id="rotator-offset-y"
            label="Y"
            name="Pivot Y"
            value={String(meter.offsetY)}
            onChange={(value) => change({ offsetY: Number(value) })}
          />
        </FieldPair>
      </Section>
      <Section label="Position">
        <PositionFields prefix="rotator" value={meter} onChange={change} />
      </Section>
    </>
  );
};

export default RotatorLayerProperties;
