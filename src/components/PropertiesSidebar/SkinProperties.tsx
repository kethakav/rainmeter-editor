import { layerManager } from "@/services/LayerManager";
import { useEditor } from "@/hooks/use-editor";
import { ColorField } from "./ColorField";
import { SizeFields } from "./FrameFields";
import { Hint, Section } from "./Section";

const SkinProperties: React.FC = () => {
  const skin = useEditor(() => layerManager.skin);

  return (
    <>
      <Section label="Size">
        <SizeFields
          prefix="skin"
          value={{ w: skin.width, h: skin.height }}
          onChange={(size) =>
            layerManager.updateSkin(
              "w" in size ? { width: size.w } : { height: size.h },
            )
          }
        />
      </Section>
      <Section label="Background color">
        <ColorField
          id="skin-background-color"
          value={skin.fill}
          onChange={(fill) => layerManager.updateSkin({ fill })}
        />
        {/* Match your wallpaper to preview the skin; it isn't exported. */}
        <Hint>
          Preview only. In Rainmeter the skin background is transparent.
        </Hint>
      </Section>
    </>
  );
};

export default SkinProperties;
