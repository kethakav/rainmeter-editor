import { Crop, ImageUp } from "lucide-react";
import { useEditor, useSelectedMeter } from "@/hooks/use-editor";
import { cn } from "@/lib/utils";
import { CropEdges, cropEdges, isCropped, setCrop } from "@/meters/image";
import { changeSelectedImage } from "@/services/imageActions";
import { getImage, naturalSize } from "@/services/imageCache";
import { layerManager } from "@/services/LayerManager";
import PropertyInput from "../customUI/PropertyInput";
import { Checkbox } from "../ui/checkbox";
import { ColorField, OpacityField } from "./ColorField";
import { AngleField, PositionFields, SizeFields } from "./FrameFields";
import { FieldPair, Hint, Section } from "./Section";

/** Picks another picture, for images and rotators. */
export const ChangeImageButton: React.FC<{ label: string }> = ({ label }) => (
  <button
    type="button"
    onClick={() => void changeSelectedImage()}
    className="field justify-center gap-2 px-2 font-medium"
  >
    <ImageUp className="h-4 w-4 shrink-0" />
    {label}
  </button>
);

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
    <>
      <Section label="Picture">
        <ChangeImageButton label="Change image" />
      </Section>
      <Section label="Crop">
        <FieldPair>
          <button
            type="button"
            id="image-crop"
            className={cn(
              "field justify-center gap-2 text-xs font-medium disabled:pointer-events-none disabled:opacity-40 touch:text-sm",
              isCropping &&
                "bg-primary text-primary-foreground hover:bg-primary/85",
            )}
            aria-pressed={isCropping}
            disabled={!image || layer.locked}
            onClick={() => layerManager.setCropping(!isCropping)}
          >
            <Crop className="h-4 w-4 shrink-0" />
            {isCropping ? "Done" : "Crop"}
          </button>
          {picture && isCropped(meter) && (
            <button
              type="button"
              id="image-crop-reset"
              className="field justify-center whitespace-nowrap text-xs font-medium touch:text-sm"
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
              Remove crop
            </button>
          )}
        </FieldPair>
        {isCropping && (
          <Hint>
            Drag the sides to crop, or the picture to move it behind them.
          </Hint>
        )}
        {cut && (
          <FieldPair>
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
          </FieldPair>
        )}
      </Section>
      <Section label="Tint">
        <FieldPair>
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
        </FieldPair>
        <div className="flex items-center gap-2 touch:-my-1.5">
          <Checkbox
            id="image-greyscale"
            checked={meter.greyscale}
            onCheckedChange={(on) => change({ greyscale: on === true })}
          />
          <label
            htmlFor="image-greyscale"
            className="flex-1 cursor-pointer py-1 text-xs font-medium touch:py-3 touch:text-sm"
          >
            Greyscale
          </label>
        </div>
        <Hint>
          White keeps the picture&apos;s colors. With greyscale on, the tint
          recolors it completely.
        </Hint>
      </Section>
      <Section label="Size">
        <SizeFields prefix="image" value={meter} onChange={change} />
      </Section>
      <Section label="Position">
        <PositionFields prefix="image" value={meter} onChange={change} />
        <FieldPair>
          <AngleField
            prefix="image"
            value={meter.angle}
            onChange={(angle) => change({ angle })}
          />
        </FieldPair>
      </Section>
    </>
  );
};

export default ImageLayerProperties;
