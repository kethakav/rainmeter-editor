import { useEditor, useSelectedMeter } from "@/hooks/use-editor";
import { CropEdges, cropEdges, isCropped, setCrop } from "@/meters/image";
import { getImage, naturalSize } from "@/services/imageCache";
import { layerManager } from "@/services/LayerManager";
import { Checkbox } from "../ui/checkbox";
import { Label } from "../ui/label";
import { ColorField, OpacityField } from "./ColorField";
import PropertyInput from "../customUI/PropertyInput";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import { Axis3D, Crop } from "lucide-react";
import { changeSelectedImage } from "@/services/imageActions";
import { Button } from "../ui/button";

const SIDES = [
  { side: "left", label: "Left" },
  { side: "right", label: "Right" },
  { side: "top", label: "Top" },
  { side: "bottom", label: "Bottom" },
] as const;

const ImageLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("image");
  const isCropping = useEditor(() => layerManager.getCroppingLayer() !== null);
  if (!selected) return null;
  const { layer, meter, change } = selected;
  const image = getImage(layer.imageSrc);
  const picture = image && naturalSize(image);
  const edges = picture && cropEdges(meter, picture);
  /** How much of each side is cut off, in the picture's pixels. */
  const cut = edges && {
    left: edges.left,
    top: edges.top,
    right: picture.width - edges.right,
    bottom: picture.height - edges.bottom,
  };

  const changeCut = (side: keyof CropEdges, pixels: number) => {
    if (!edges) return;
    const at = {
      left: pixels,
      top: pixels,
      right: picture.width - pixels,
      bottom: picture.height - pixels,
    }[side];
    change(setCrop(meter, picture, { ...edges, [side]: at }));
  };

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
      <SidebarGroup>
        <SidebarGroupLabel>Crop</SidebarGroupLabel>
        <div className="flex space-x-2 px-2 py-2">
          <Button
            id="image-crop"
            variant={isCropping ? "default" : "outline"}
            className="shadow-none"
            aria-pressed={isCropping}
            disabled={!image || layer.locked}
            onClick={() => layerManager.setCropping(!isCropping)}
          >
            <Crop /> {isCropping ? "Done" : "Crop"}
          </Button>
          {picture && isCropped(meter) && (
            <Button
              id="image-crop-reset"
              variant="outline"
              className="shadow-none"
              onClick={() =>
                change(
                  setCrop(meter, picture, {
                    left: 0,
                    top: 0,
                    right: picture.width,
                    bottom: picture.height,
                  }),
                )
              }
            >
              Remove Crop
            </Button>
          )}
        </div>
        {isCropping && (
          <p className="px-2 text-xs text-muted-foreground">
            Drag the sides to crop, or the picture to move it behind them.
          </p>
        )}
        {cut && (
          <div className="grid grid-cols-2 gap-4 px-2 py-2">
            {SIDES.map(({ side, label }) => (
              <PropertyInput
                key={side}
                id={`image-crop-${side}`}
                label={label}
                min={0}
                value={String(cut[side])}
                onChange={(value) => changeCut(side, Number(value))}
              />
            ))}
          </div>
        )}
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Tint</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          <ColorField
            id="image-tint"
            value={meter.tintColor}
            onChange={(tintColor) => change({ tintColor })}
          />
          <OpacityField
            id="image-opacity"
            value={meter.opacity}
            onChange={(opacity) => change({ opacity })}
          />
        </div>
        <div className="flex items-center space-x-2 px-2 py-2">
          <Checkbox
            id="image-greyscale"
            checked={meter.greyscale}
            onCheckedChange={(on) => change({ greyscale: on === true })}
          />
          <Label htmlFor="image-greyscale" className="text-xs">
            Greyscale
          </Label>
        </div>
        <p className="px-2 text-xs text-muted-foreground">
          White keeps the picture&apos;s colors. With greyscale on, the tint
          recolors it completely.
        </p>
      </SidebarGroup>
    </div>
  );
};

export default ImageLayerProperties;
