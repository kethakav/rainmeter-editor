import { useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  Gauge,
  Image,
  Lock,
  LockOpen,
  Minus,
  Pencil,
  Square,
  Trash,
  Type,
} from "lucide-react";
import { displayName } from "@/services/layerNames";
import { layerManager } from "@/services/LayerManager";
import type { LayerConfig } from "@/types/layers";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { SidebarMenuButton } from "./ui/sidebar";

const ICONS = {
  text: Type,
  image: Image,
  rotator: Gauge,
  bar: Minus,
  shape: Square,
};

const actionClass =
  "h-8 w-7 shrink-0 text-sidebar-foreground/40 hover:text-sidebar-foreground";

/** One row of the layer list. */
export const LayerItem: React.FC<{
  layer: LayerConfig;
  isSelected: boolean;
}> = ({ layer, isSelected }) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: layer.id });
  const [isRenaming, setIsRenaming] = useState(false);
  const renameOnClose = useRef(false);
  const name = displayName(layer.name, layer.meter);
  const Icon = ICONS[layer.type];
  const { visible, locked } = layer;

  const finishRename = (value: string) => {
    setIsRenaming(false);
    if (value.trim() !== name) layerManager.renameLayer(layer.id, value);
  };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-center"
    >
      {isRenaming ? (
        <Input
          aria-label="Layer name"
          className="h-8 min-w-0 flex-1 px-2 shadow-none"
          defaultValue={name}
          maxLength={60}
          autoFocus
          onFocus={(e) => e.target.select()}
          onBlur={(e) => finishRename(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") finishRename(e.currentTarget.value);
            if (e.key === "Escape") setIsRenaming(false);
          }}
        />
      ) : (
        <SidebarMenuButton
          {...attributes}
          {...listeners}
          className="min-w-0 flex-1 justify-start"
          variant={isSelected ? "outline" : "default"}
          onClick={() => layerManager.selectLayer(layer.id)}
          onDoubleClick={() => setIsRenaming(true)}
          title={name}
        >
          <Icon style={{ height: "14px" }} />
          <span className={visible ? "" : "opacity-40"}>{name}</span>
        </SidebarMenuButton>
      )}
      <Button
        variant="ghost"
        size="icon"
        className={`${actionClass} ${visible ? "" : "text-sidebar-foreground"}`}
        aria-label={`Hide ${name}`}
        aria-pressed={!visible}
        title={visible ? "Hide" : "Show (hidden layers aren't exported)"}
        onClick={() => layerManager.toggleLayerVisibility(layer.id)}
      >
        {visible ? <Eye /> : <EyeOff />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={`${actionClass} ${locked ? "text-sidebar-foreground" : ""}`}
        aria-label={`Lock ${name}`}
        aria-pressed={locked}
        title={locked ? "Unlock" : "Lock its place on the canvas"}
        onClick={() => layerManager.toggleLayerLock(layer.id)}
      >
        {locked ? <Lock /> : <LockOpen />}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={actionClass}
            aria-label={`More for ${name}`}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(e) => {
            // The closing menu moves the focus, which would end renaming: only
            // start it now, and let the name field keep the focus.
            if (!renameOnClose.current) return;
            renameOnClose.current = false;
            e.preventDefault();
            setIsRenaming(true);
          }}
        >
          <DropdownMenuItem
            onSelect={() => {
              renameOnClose.current = true;
            }}
          >
            <Pencil /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => layerManager.duplicateLayers([layer.id])}
          >
            <Copy /> Duplicate
            <DropdownMenuShortcut>Ctrl+D</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => layerManager.removeLayer(layer.id)}
          >
            <Trash /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
