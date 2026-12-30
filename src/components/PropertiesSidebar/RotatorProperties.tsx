import { useSelectedMeter } from "@/hooks/use-editor";
import { ROTATOR_MEASURES, measuresIn } from "@/services/measures";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Button } from "../ui/button";
import { changeSelectedImage } from "@/services/imageActions";

/** What choosing a measure type selects. */
const FIRST_MEASURE: Record<string, string> = {
  time: "rotator-time-second",
  cpu: "rotator-cpu-average",
  disk: "rotator-disk-c-usage",
};

const RotatorLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("rotator");
  if (!selected) return null;
  const { layer, meter, change, setMeasure } = selected;
  const measureType =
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
      <SidebarGroup className="pb-0">
        <SidebarGroupLabel>Measure Type</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Select Measure Type */}
          <Select
            value={measureType}
            onValueChange={(type) => setMeasure(FIRST_MEASURE[type])}
          >
            <SelectTrigger id="measure-select" className="w-52 shadow-none">
              <SelectValue placeholder="Select Measure Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="time">Time</SelectItem>
              <SelectItem value="cpu">CPU</SelectItem>
              <SelectItem value="disk">Disk</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </SidebarGroup>
      {measureType === "time" && (
        <SidebarGroup className="pb-0">
          <SidebarGroupLabel>Time Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Measure Category */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="category-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Time Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(ROTATOR_MEASURES, "time").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {measureType === "cpu" && (
        <SidebarGroup className="pb-0">
          <SidebarGroupLabel>CPU Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Measure Category */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="category-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select CPU Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(ROTATOR_MEASURES, "cpu").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {measureType === "disk" && (
        <SidebarGroup className="pb-0">
          <SidebarGroupLabel>Disk Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Measure Category */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="category-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Disk Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(ROTATOR_MEASURES, "disk").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
    </div>
  );
};

export default RotatorLayerProperties;
