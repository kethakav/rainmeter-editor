import { BAR_MEASURES } from "@/services/measures";
import { useLayerContext } from "@/context/LayerContext";
import { layerManager } from "@/services/LayerManager";
import { BarMeter, newBar } from "@/meters/bar";
import { BarObject } from "@/meters/BarObject";
import { useEffect, useState } from "react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";
import { Blend } from "lucide-react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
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
  const canvas = layerManager.getCanvas();
  const { selectedLayer } = useLayerContext();
  const selectedLayerId = selectedLayer?.id;

  const [bar, setBar] = useState<BarMeter>(() => newBar(0, 0));
  const [measure, setMeasure] = useState("bar-cpu");

  useEffect(() => {
    const layer = layerManager
      .getLayers()
      .find((layer) => layer.id === selectedLayerId);
    const refresh = () => {
      if (layer?.fabricObject instanceof BarObject) {
        if (layer.measure === "") layer.measure = "bar-cpu";
        setBar(layer.fabricObject.meter);
        setMeasure(layer.measure);
      }
    };
    refresh();
    if (!canvas) return;
    const unsubscribe = [
      canvas.on("selection:created", refresh),
      canvas.on("selection:updated", refresh),
      canvas.on("object:modified", refresh),
      canvas.on("object:moving", refresh),
    ];
    return () => unsubscribe.forEach((off) => off());
  }, [canvas, selectedLayerId]);

  const change = (values: Partial<Omit<BarMeter, "type">>) => {
    const object = layerManager
      .getLayers()
      .find((layer) => layer.id === selectedLayerId)?.fabricObject;
    if (!(object instanceof BarObject)) return;
    object.update(values);
    setBar(object.meter);
    canvas?.renderAll();
  };

  const changeMeasure = (value: string) => {
    layerManager.updateMeasureForSelectedLayer(value);
    setMeasure(value);
  };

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
          <div className="flex items-center rounded-md border border-input pl-2 w-24">
            <Input
              id="bar-foreground-color"
              type="color"
              className="w-8 h-8 border-none shadow-none pl-0 mx-0 mb-0.5 focus-visible:ring-transparent"
              value={bar.barColor}
              onChange={(e) => change({ barColor: e.target.value })}
            />
            <Label className="text-xs mb-0.5 pl-0">
              {bar.barColor.toUpperCase()}
            </Label>
          </div>
          {/* Opacity */}
          <div className="relative flex items-center">
            <PropertyInput
              id="bar-foreground-opacity"
              label="Opacity"
              min={0}
              max={100}
              icon={Blend}
              value={String(bar.barOpacity * 100)} // Display as percentage
              onChange={(value) => change({ barOpacity: Number(value) / 100 })} // Convert back to decimal
            />
            <span className="absolute right-2 text-gray-500">%</span>{" "}
            {/* Display percentage sign inside the input */}
          </div>
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Background</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          <div className="flex items-center rounded-md border border-input pl-2 w-24">
            <Input
              id="bar-background-color"
              type="color"
              className="w-8 h-8 border-none shadow-none pl-0 mx-0 mb-0.5 focus-visible:ring-transparent"
              value={bar.solidColor}
              onChange={(e) => change({ solidColor: e.target.value })}
            />
            <Label className="text-xs mb-0.5 pl-0">
              {bar.solidColor.toUpperCase()}
            </Label>
          </div>
          {/* Opacity */}
          <div className="relative flex items-center">
            <PropertyInput
              id="bar-background-opacity"
              label="Opacity"
              min={0}
              max={100}
              icon={Blend}
              value={String(bar.solidOpacity * 100)} // Display as percentage
              onChange={(value) =>
                change({ solidOpacity: Number(value) / 100 })
              } // Convert back to decimal
            />
            <span className="absolute right-2 text-gray-500">%</span>{" "}
            {/* Display percentage sign inside the input */}
          </div>
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup className="py-0">
        <SidebarGroupLabel>Bar Measure</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Select Disk Measure */}
          <Select
            value={measure}
            onValueChange={changeMeasure}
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
