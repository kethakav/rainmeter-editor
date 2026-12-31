"use client";

// import * as React from "react"
import { FilePlus, Import, Save } from "lucide-react";

// import { NavFavorites } from "@/components/nav-favorites"
// import { NavMain } from "@/components/nav-main"
// import { NavSecondary } from "@/components/nav-secondary"
// import { NavWorkspaces } from "@/components/nav-workspaces"
// import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { layerManager } from "@/services/LayerManager";
import { useEditor } from "@/hooks/use-editor";
import { LayerItem } from "./LayerItem";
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
import { Badge } from "./ui/badge";
import { version } from "../../package.json";
import { platform } from "@/platform";
import {
  newProjectAction,
  openProjectAction,
  saveProjectAction,
} from "@/services/projectActions";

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
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a href="#">
                {/* <div className="flex aspect-square size-8 items-center justify-center rounded-lg">
                  <img 
                    src={appLogo} 
                    alt="Rainmeter Editor Logo" 
                    className="w-full h-full object-contain"
                  />
                </div> */}
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    Rainmeter Editor
                  </span>
                </div>
                <Badge variant="outline" className="ml-2">
                  v{version}
                </Badge>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarSeparator className="mx-0" />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={saveProjectAction}
              tooltip="Save the project to a .rmproj file (Ctrl+S)"
            >
              <span>
                <Save style={{ width: "18px" }} />
              </span>
              <span className="text-xs font-semibold">Save Project</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={openProjectAction}
              tooltip="Open a .rmproj project file (Ctrl+O)"
            >
              <span>
                <Import style={{ width: "18px" }} />
              </span>
              <span className="text-xs font-semibold">Import Project</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {/* The Windows app starts empty; with autosave this is the only way. */}
          {platform.autosave && (
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={newProjectAction}
                tooltip="Start again with an empty skin"
              >
                <span>
                  <FilePlus style={{ width: "18px" }} />
                </span>
                <span className="text-xs font-semibold">New Project</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Layers</SidebarGroupLabel>
          <SidebarMenu>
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
                  <SidebarMenuItem key={layer.id} className="px-2">
                    <LayerItem
                      layer={layer}
                      isSelected={selectedIds.includes(layer.id)}
                    />
                  </SidebarMenuItem>
                ))}
              </SortableContext>
            </DndContext>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
};

export default SidebarLeft;

// export function SidebarLeft({
//   ...props
// }: React.ComponentProps<typeof Sidebar>) {
//   return (
//     <Sidebar className="border-r-0" {...props}>
//   <SidebarHeader>
//     {/* <TeamSwitcher teams={data.teams} />
//     <NavMain items={data.navMain} /> */}
//   </SidebarHeader>
//       <SidebarContent>
//         {/* <NavFavorites favorites={data.favorites} />
//         <NavWorkspaces workspaces={data.workspaces} />
//         <NavSecondary items={data.navSecondary} className="mt-auto" /> */}
//       </SidebarContent>
//       <SidebarRail />
//     </Sidebar>
//   )
// }
