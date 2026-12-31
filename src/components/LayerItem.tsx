import { useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { displayName, typeLabel } from "@/services/layerNames";
import { layerManager } from "@/services/LayerManager";
import type { LayerConfig } from "@/types/layers";
import { LAYER_ICONS } from "./layerIcons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const actionClass =
  "flex h-full w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors last:w-8 touch:last:w-10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch:w-10 [&_svg]:h-4 [&_svg]:w-4";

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
  const Icon = LAYER_ICONS[typeLabel(layer.meter)];
  const { visible, locked } = layer;

  const finishRename = (value: string) => {
    setIsRenaming(false);
    if (value.trim() !== name) layerManager.renameLayer(layer.id, value);
  };
  /** Controls show on the selected row, and on the one in use. */
  const whenIdle =
    !isSelected &&
    "hidden group-focus-within/row:flex group-hover/row:flex group-has-[[data-state=open]]/row:flex touch:!hidden";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group/row flex h-9 items-center rounded-lg text-[0.8125rem] transition-colors touch:h-11 touch:text-sm",
        isSelected ? "bg-accent font-medium" : "hover:bg-muted",
      )}
    >
      {isRenaming ? (
        <input
          aria-label="Layer name"
          className="mx-0.5 h-8 min-w-0 flex-1 rounded-md bg-card px-2 font-normal outline-none ring-2 ring-ring touch:h-10 touch:text-base"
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
        <button
          {...attributes}
          {...listeners}
          aria-current={isSelected}
          className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg pl-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => layerManager.selectLayer(layer.id)}
          onDoubleClick={() => setIsRenaming(true)}
          title={name}
        >
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              !isSelected && "text-muted-foreground",
              !visible && "opacity-40",
            )}
          />
          <span className={cn("truncate", !visible && "opacity-40")}>
            {name}
          </span>
        </button>
      )}
      {/* A hidden or locked layer always shows that it is. */}
      <button
        className={cn(actionClass, visible ? whenIdle : "text-foreground")}
        aria-label={`Hide ${name}`}
        aria-pressed={!visible}
        title={visible ? "Hide" : "Show (hidden layers aren't exported)"}
        onClick={() => layerManager.toggleLayerVisibility(layer.id)}
      >
        {visible ? <Eye /> : <EyeOff />}
      </button>
      <button
        className={cn(actionClass, locked ? "text-foreground" : whenIdle)}
        aria-label={`Lock ${name}`}
        aria-pressed={locked}
        title={locked ? "Unlock" : "Lock its place on the canvas"}
        onClick={() => layerManager.toggleLayerLock(layer.id)}
      >
        {locked ? <Lock /> : <LockOpen />}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(actionClass, whenIdle)}
            aria-label={`More for ${name}`}
          >
            <Ellipsis />
          </button>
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
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};
