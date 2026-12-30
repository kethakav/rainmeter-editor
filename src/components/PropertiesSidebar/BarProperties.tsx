import { ColorField, OpacityField } from "./ColorField";
import { useSelectedMeter } from "@/hooks/use-editor";
import { BAR_MEASURES } from "@/services/measures";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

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
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>Bar Properties</SidebarGroupLabel>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Transform</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* X Position */}
          <PropertyInput
            id="bar-x"
            label="X"
            value={String(bar.x)}
            onChange={(value) => change({ x: Number(value) })}
          />

          {/* Y Position */}
          <PropertyInput
            id="bar-y"
            label="Y"
            value={String(bar.y)}
            onChange={(value) => change({ y: Number(value) })}
          />
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Width */}
          <PropertyInput
            id="bar-width"
            label="W"
            min={1}
            value={String(bar.w)}
            onChange={(value) => change({ w: Number(value) })}
          />

          {/* Height */}
          <PropertyInput
            id="bar-height"
            label="H"
            min={1}
            value={String(bar.h)}
            onChange={(value) => change({ h: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Fill Direction</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          <Select
            value={direction.id}
            onValueChange={(id) => {
              const { orientation, flip } = DIRECTIONS.find(
                (d) => d.id === id,
              )!;
              change({ orientation, flip });
            }}
          >
            <SelectTrigger id="bar-direction" className="w-52 shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIRECTIONS.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Foreground</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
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
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Background</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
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
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup className="py-0">
        <SidebarGroupLabel>Bar Measure</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Select Disk Measure */}
          <Select
            value={layer.measure}
            onValueChange={setMeasure}
            defaultValue="bar-cpu"
          >
            <SelectTrigger id="bar-measure" className="w-52 shadow-none">
              <SelectValue placeholder="Select Bar Measure" />
            </SelectTrigger>
            <SelectContent>
              {BAR_MEASURES.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SidebarGroup>
    </div>
  );
};

export default BarLayerProperties;
