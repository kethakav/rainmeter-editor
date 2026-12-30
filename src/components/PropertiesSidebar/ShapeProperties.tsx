import { ColorField, OpacityField } from "./ColorField";
import { useSelectedMeter } from "@/hooks/use-editor";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";

const TITLES = {
  rect: "Rectangle",
  circle: "Circle",
  triangle: "Triangle",
  line: "Line",
};

const ShapeLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("shape");
  if (!selected) return null;
  const { meter, change } = selected;
  const isLine = meter.shape === "line";
  const isRect = meter.shape === "rect";

  return (
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>{TITLES[meter.shape]} Properties</SidebarGroupLabel>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Transform</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* X Position */}
          <PropertyInput
            id="shape-x"
            label="X"
            value={String(meter.x)}
            onChange={(value) => change({ x: Number(value) })}
          />
          {/* Y Position */}
          <PropertyInput
            id="shape-y"
            label="Y"
            value={String(meter.y)}
            onChange={(value) => change({ y: Number(value) })}
          />
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Width */}
          <PropertyInput
            id="shape-width"
            label={isLine ? "Length" : "W"}
            min={1}
            value={String(meter.w)}
            onChange={(value) => change({ w: Number(value) })}
          />
          {/* Height */}
          {!isLine && (
            <PropertyInput
              id="shape-height"
              label="H"
              min={1}
              value={String(meter.h)}
              onChange={(value) => change({ h: Number(value) })}
            />
          )}
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Rotation */}
          <PropertyInput
            id="shape-rotation"
            label="Angle"
            value={String(meter.angle)}
            onChange={(value) => change({ angle: Number(value) })}
          />
        </div>
        {isRect && (
          <div className="flex space-x-4 px-2 py-2">
            <PropertyInput
              id="shape-corner-radius"
              label="Radius"
              min={0}
              value={String(meter.radius)}
              onChange={(value) => change({ radius: Number(value) })}
            />
          </div>
        )}
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>{isLine ? "Color" : "Fill"}</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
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
        </div>
      </SidebarGroup>
      {!isLine && (
        <>
          <SidebarSeparator />
          <SidebarGroup>
            <SidebarGroupLabel>Stroke</SidebarGroupLabel>
            <div className="flex space-x-4 px-2 py-2">
              <ColorField
                id="shape-stroke-color"
                value={meter.strokeColor}
                onChange={(strokeColor) => change({ strokeColor })}
              />
              <PropertyInput
                id="shape-stroke-width"
                label="Width"
                min={0}
                value={String(meter.strokeWidth)}
                onChange={(value) => change({ strokeWidth: Number(value) })}
              />
            </div>
            <div className="flex space-x-4 px-2 py-2">
              <OpacityField
                id="shape-stroke-opacity"
                value={meter.strokeOpacity}
                onChange={(strokeOpacity) => change({ strokeOpacity })}
              />
            </div>
          </SidebarGroup>
        </>
      )}
      {isLine && (
        <>
          <SidebarSeparator />
          <SidebarGroup>
            <SidebarGroupLabel>Thickness</SidebarGroupLabel>
            <div className="flex space-x-4 px-2 py-2">
              <PropertyInput
                id="shape-stroke-width"
                label="Width"
                min={0}
                value={String(meter.strokeWidth)}
                onChange={(value) => change({ strokeWidth: Number(value) })}
              />
            </div>
          </SidebarGroup>
        </>
      )}
    </div>
  );
};

export default ShapeLayerProperties;
