import { ImageUp } from "lucide-react";
import { useSelectedMeter } from "@/hooks/use-editor";
import { changeSelectedImage } from "@/services/imageActions";
import { AngleField, PositionFields, SizeFields } from "./FrameFields";
import { FieldPair, Section } from "./Section";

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

const ImageLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("image");
  if (!selected) return null;
  const { meter, change } = selected;

  return (
    <>
      <Section label="Picture">
        <ChangeImageButton label="Change image" />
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
