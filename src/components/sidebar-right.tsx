import { useEffect, useState } from "react";
import { Frame, Layers, SlidersHorizontal, X } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useEditor, useSelectedLayer } from "@/hooks/use-editor";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ExportFormat, platform } from "@/platform";
import { exportSkin } from "@/services/ExportToINI";
import { typeLabel } from "@/services/layerNames";
import { layerManager } from "@/services/LayerManager";
import type { SkinMetadata } from "@/services/SkinIniBuilder";
import ExportModal from "./ExportModal";
import { LAYER_ICONS } from "./layerIcons";
import BarLayerProperties from "./PropertiesSidebar/BarProperties";
import ImageLayerProperties from "./PropertiesSidebar/ImageProperties";
import RotatorLayerProperties from "./PropertiesSidebar/RotatorProperties";
import ShapeLayerProperties from "./PropertiesSidebar/ShapeProperties";
import SkinProperties from "./PropertiesSidebar/SkinProperties";
import TextLayerProperties from "./PropertiesSidebar/TextProperties";
import { Button } from "./ui/button";
import UndoRedoButtons from "./UndoRedoButtons";

export function SidebarRight({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const meter = useSelectedLayer()?.meter;
  const selectedCount = useEditor(() => layerManager.selectedIds.length);

  useEffect(() => {
    void platform.checkForUpdates();
  }, []);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  // Below 1024px (phones, narrow windows) this panel opens over the canvas.
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const { toast } = useToast();

  const handleExport = async (
    metadata: SkinMetadata,
    allowScrollResize: boolean,
    format: ExportFormat,
  ) => {
    try {
      const result = await exportSkin(metadata, allowScrollResize, format);
      if (result.status === "cancelled") return false;
      toast({ title: "Skin exported", description: result.description });
      return true;
    } catch (error) {
      console.error("Export failed:", error);
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
      return false;
    }
  };

  const { name, icon: Icon } = meter
    ? { name: typeLabel(meter), icon: LAYER_ICONS[typeLabel(meter)] }
    : selectedCount > 1
      ? { name: `${selectedCount} layers`, icon: Layers }
      : { name: "Skin", icon: Frame };

  const panel = (
    <Sidebar
      collapsible="none"
      aria-label="Properties"
      role="region"
      className={cn(
        "floating overflow-hidden rounded-panel lg:relative lg:z-10 lg:my-3 lg:mr-3 lg:flex lg:h-[calc(100svh-1.5rem)] lg:w-[15.5rem] lg:shrink-0",
        isPanelOpen
          ? "fixed inset-x-2 bottom-2 z-50 h-[50svh] w-auto max-lg:shadow-lg md:left-auto md:w-80"
          : "hidden",
      )}
      {...props}
    >
      <SidebarHeader className="hidden h-14 shrink-0 flex-row items-center justify-between border-b px-3 lg:flex">
        <UndoRedoButtons />
        <Button size="sm" onClick={() => setIsExportModalOpen(true)}>
          Export
        </Button>
      </SidebarHeader>
      <div className="flex h-[3.25rem] shrink-0 items-center gap-2 pl-4 pr-1">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h2 className="flex-1 text-sm font-semibold">{name}</h2>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setIsPanelOpen(false)}
        >
          <X />
          <span className="sr-only">Close properties</span>
        </Button>
      </div>
      <SidebarContent className="block">
        {selectedCount === 0 && <SkinProperties />}
        {selectedCount > 1 && (
          <p className="px-4 text-xs text-muted-foreground">
            Drag or use the arrow keys to move them, Delete to remove them.
          </p>
        )}
        {meter?.type === "text" && <TextLayerProperties />}
        {meter?.type === "image" && <ImageLayerProperties />}
        {meter?.type === "rotator" && <RotatorLayerProperties />}
        {meter?.type === "bar" && <BarLayerProperties />}
        {meter?.type === "shape" && <ShapeLayerProperties />}
      </SidebarContent>
    </Sidebar>
  );

  return (
    <>
      {/* Small screens: the panels are closed, so their actions go here. */}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-40 flex items-center justify-between [&>*]:pointer-events-auto lg:hidden">
        <div className="floating rounded-panel p-[0.3125rem] md:invisible">
          <SidebarTrigger className="h-8 w-8" />
        </div>
        <div className="floating flex items-center gap-0.5 rounded-panel p-[0.3125rem]">
          <UndoRedoButtons />
          <Button
            variant={isPanelOpen ? "default" : "ghost"}
            size="icon"
            aria-expanded={isPanelOpen}
            onClick={() => setIsPanelOpen((open) => !open)}
          >
            <SlidersHorizontal />
            <span className="sr-only">Properties</span>
          </Button>
          <Button
            size="sm"
            className="ml-1"
            onClick={() => setIsExportModalOpen(true)}
          >
            Export
          </Button>
        </div>
      </div>
      {panel}
      <ExportModal
        onExport={handleExport}
        open={isExportModalOpen}
        onOpenChange={setIsExportModalOpen}
      />
    </>
  );
}
