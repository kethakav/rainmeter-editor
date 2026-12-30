import { layerManager } from "@/services/LayerManager";
import { useEditor } from "@/hooks/use-editor";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";
import { ColorField } from "./ColorField";

const SkinProperties: React.FC = () => {
  const skin = useEditor(() => layerManager.skin);

  return (
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>Skin Properties</SidebarGroupLabel>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Size</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Width */}
          <PropertyInput
            id="skin-width"
            label="W"
            min={1}
            value={String(skin.width)}
            onChange={(value) =>
              layerManager.updateSkin({ width: Number(value) })
            }
          />
          {/* Height */}
          <PropertyInput
            id="skin-height"
            label="H"
            min={1}
            value={String(skin.height)}
            onChange={(value) =>
              layerManager.updateSkin({ height: Number(value) })
            }
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Background Color</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          <ColorField
            id="skin-background-color"
            value={skin.fill}
            onChange={(fill) => layerManager.updateSkin({ fill })}
          />
        </div>
        {/* Match your wallpaper to preview the skin; it isn't exported. */}
        <p className="px-2 text-xs text-muted-foreground">
          Preview only. In Rainmeter the skin background is transparent.
        </p>
      </SidebarGroup>
    </div>
  );
};

export default SkinProperties;
