import { Bug, FilePlus, FolderOpen, Save, Trash2 } from "lucide-react";
import { FaDiscord, FaReddit } from "react-icons/fa";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { useEditor } from "@/hooks/use-editor";
import { cn } from "@/lib/utils";
import { platform } from "@/platform";
import { layerManager } from "@/services/LayerManager";
import {
  newProjectAction,
  openProjectAction,
  saveProjectAction,
} from "@/services/projectActions";
import type { LayerConfig } from "@/types/layers";
import { version } from "../../package.json";
import { layerLook } from "./layerLook";
import Logo from "./Logo";
import { ModeToggle } from "./mode-toggle";
import { Button } from "./ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface SortableItemProps {
  layer: LayerConfig;
  isSelected: boolean;
}

const SortableItem: React.FC<SortableItemProps> = ({ layer, isSelected }) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: layer.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const { icon: Icon } = layerLook(layer.meter);
  const name = layer.name.replace(/(\D)(\d)/, "$1 $2");

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex h-9 items-center rounded-lg text-[0.8125rem] transition-colors touch:h-11 touch:text-sm",
        isSelected ? "bg-accent font-medium" : "hover:bg-muted",
      )}
    >
      <button
        {...attributes}
        {...listeners}
        aria-current={isSelected}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg pl-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => layerManager.selectLayer(layer.id)}
      >
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            !isSelected && "text-muted-foreground",
          )}
        />
        <span className="truncate">{name}</span>
      </button>
      {/* On the selected layer, and on the one under the mouse or in focus. */}
      <button
        onClick={() => layerManager.removeLayer(layer.id)}
        className={cn(
          "flex h-full w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 touch:w-11",
          !isSelected && "opacity-0 touch:hidden",
        )}
      >
        <Trash2 className="h-4 w-4" />
        <span className="sr-only">Delete {name}</span>
      </button>
    </li>
  );
};

/** A page about the editor, opened outside it. */
const FooterLink: React.FC<{
  label: string;
  url: string;
  children: React.ReactNode;
}> = ({ label, url, children }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon" onClick={() => open(url)}>
        {children}
        <span className="sr-only">{label}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

/** A project button, with its keyboard shortcut as a tooltip. */
const ProjectButton: React.FC<
  React.ComponentProps<typeof Button> & { tooltip: string }
> = ({ tooltip, ...props }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button size="sm" {...props} />
    </TooltipTrigger>
    <TooltipContent side="bottom">{tooltip}</TooltipContent>
  </Tooltip>
);

const SidebarLeft: React.FC = () => {
  // The list shows the top layer first.
  const bottomUp = useEditor(() => layerManager.layers);
  const layers = [...bottomUp].reverse();
  const selectedIds = useEditor(() => layerManager.selectedIds);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 10,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = layers.findIndex((layer) => layer.id === active.id);
      const newIndex = layers.findIndex((layer) => layer.id === over.id);

      if (oldIndex !== -1 && newIndex !== -1) {
        const newLayerOrder = arrayMove(layers, oldIndex, newIndex);
        layerManager.reorderLayers(
          newLayerOrder.map((layer) => layer.id).reverse(),
        );
      }
    }
  };

  return (
    <Sidebar variant="floating" className="p-3 pr-0">
      <SidebarHeader className="gap-3 border-b p-3">
        <div className="flex h-8 items-center justify-between touch:h-11">
          <h1 className="flex items-baseline gap-[0.38em] whitespace-nowrap pl-[5px] text-sm font-semibold">
            <Logo />
            Rainmeter Editor
          </h1>
          {/* The Windows app starts empty; with autosave this is the only way. */}
          {platform.autosave && (
            <ProjectButton
              variant="ghost"
              className="px-2.5 text-xs text-muted-foreground"
              tooltip="Start again with an empty skin"
              onClick={newProjectAction}
            >
              <FilePlus />
              New
            </ProjectButton>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ProjectButton
            variant="secondary"
            className="text-xs touch:text-sm"
            tooltip="Open a .rmproj project file (Ctrl+O)"
            onClick={openProjectAction}
          >
            <FolderOpen />
            Open
          </ProjectButton>
          <ProjectButton
            variant="secondary"
            className="text-xs touch:text-sm"
            tooltip="Save the project to a .rmproj file (Ctrl+S)"
            onClick={saveProjectAction}
          >
            <Save />
            Save
          </ProjectButton>
        </div>
      </SidebarHeader>
      <SidebarContent className="gap-0 p-2">
        <h2 className="flex h-8 shrink-0 items-center px-2.5 text-xs font-medium text-muted-foreground">
          Layers
        </h2>
        {layers.length === 0 && (
          <p className="px-2.5 py-1 text-xs text-muted-foreground">
            No layers yet.
          </p>
        )}
        <ul className="grid gap-1">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
            modifiers={[restrictToVerticalAxis]}
          >
            <SortableContext
              items={layers.map((layer) => layer.id)}
              strategy={verticalListSortingStrategy}
            >
              {layers.map((layer) => (
                <SortableItem
                  key={layer.id}
                  layer={layer}
                  isSelected={selectedIds.includes(layer.id)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </ul>
      </SidebarContent>
      <SidebarFooter className="flex-row items-center gap-0 border-t">
        <ModeToggle />
        <FooterLink
          label="Join our Subreddit"
          url="https://www.reddit.com/r/rainmetereditor/"
        >
          <FaReddit />
        </FooterLink>
        <FooterLink
          label="Join our Discord"
          url="https://discord.gg/tzY82KkS4H"
        >
          <FaDiscord />
        </FooterLink>
        <FooterLink
          label="Report a bug"
          url="https://github.com/kethakav/rainmeter-editor/issues"
        >
          <Bug />
        </FooterLink>
        <span className="ml-auto pr-2 text-xs text-muted-foreground">
          v{version}
        </span>
      </SidebarFooter>
    </Sidebar>
  );
};

export default SidebarLeft;
