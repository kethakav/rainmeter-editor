import { useSelectedMeter } from "@/hooks/use-editor";
import PropertyInput from "../customUI/PropertyInput";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import { Axis3D } from "lucide-react";
import { changeSelectedImage } from "@/services/imageActions";
import { Button } from "../ui/button";

const ImageLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("image");
  if (!selected) return null;
  const { meter, change } = selected;

  return (
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>Image Properties</SidebarGroupLabel>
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
            Change Image
          </Button>
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Transform</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* X Position */}
          <PropertyInput
            id="image-x"
            label="X"
            value={String(meter.x)}
            onChange={(value) => change({ x: Number(value) })}
          />

          {/* Y Position */}
          <PropertyInput
            id="image-y"
            label="Y"
            value={String(meter.y)}
            onChange={(value) => change({ y: Number(value) })}
          />
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Width */}
          <PropertyInput
            id="image-width"
            label="W"
            min={1}
            value={String(meter.w)}
            onChange={(value) => change({ w: Number(value) })}
          />

          {/* Height */}
          <PropertyInput
            id="image-height"
            label="H"
            min={1}
            value={String(meter.h)}
            onChange={(value) => change({ h: Number(value) })}
          />
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Rotation */}
          <PropertyInput
            id="image-rotation"
            label="Rotation"
            icon={Axis3D}
            value={String(meter.angle)}
            onChange={(value) => change({ angle: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
    </div>
  );
};

export default ImageLayerProperties;
