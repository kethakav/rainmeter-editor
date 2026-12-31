import { useSelectedMeter } from "@/hooks/use-editor";
import { MaxSpeedField, SelectField } from "./MeasureFields";
import {
  CATEGORY_NAMES,
  ROTATOR_MEASURES,
  measuresIn,
} from "@/services/measures";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";
import {
  CircleArrowOutUpRight,
  RotateCw,
  UnfoldHorizontal,
  UnfoldVertical,
} from "lucide-react";
import { Button } from "../ui/button";
import { changeSelectedImage } from "@/services/imageActions";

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
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>Rotator Properties</SidebarGroupLabel>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Image</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Source */}
          <Button
            variant="outline"
            onClick={() => void changeSelectedImage()}
            className="shadow-none"
          >
            Change Rotator Image
          </Button>
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Transform</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* X Position */}
          <PropertyInput
            id="rotator-x"
            label="X"
            value={String(meter.x)}
            onChange={(value) => change({ x: Number(value) })}
          />

          {/* Y Position */}
          <PropertyInput
            id="rotator-y"
            label="Y"
            value={String(meter.y)}
            onChange={(value) => change({ y: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Pivot Point</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Offset X */}
          <PropertyInput
            id="rotator-offset-x"
            label="Offset X"
            icon={UnfoldHorizontal}
            value={String(meter.offsetX)}
            onChange={(value) => change({ offsetX: Number(value) })}
          />

          {/* Offset Y */}
          <PropertyInput
            id="rotator-offset-y"
            label="Offset Y"
            icon={UnfoldVertical}
            value={String(meter.offsetY)}
            onChange={(value) => change({ offsetY: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Rotation Angles</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Start Angle */}
          <PropertyInput
            id="rotator-start-angle"
            label="Start Angle"
            icon={CircleArrowOutUpRight}
            value={String(meter.startAngle)}
            onChange={(value) => change({ startAngle: Number(value) })}
          />

          {/* Rotation Angle */}
          <PropertyInput
            id="rotator-rotation-angle"
            label="Rotation Angle"
            icon={RotateCw}
            value={String(meter.rotationAngle)}
            onChange={(value) => change({ rotationAngle: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SelectField
        id="measure-select"
        label="Measure Type"
        value={category}
        options={MEASURE_TYPES}
        onChange={(type) => setMeasure(FIRST_MEASURE[type])}
      />
      <SelectField
        id="category-select"
        label={`${CATEGORY_NAMES[category]} Measure`}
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
    </div>
  );
};

export default RotatorLayerProperties;
