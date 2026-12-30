import { useEffect, useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ExportFormat, platform } from "@/platform";
import { useToast } from "@/hooks/use-toast";
import { exportSkin } from "@/services/ExportToINI";
import type { SkinMetadata } from "@/services/SkinIniBuilder";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Button } from "./ui/button";
import { Bug, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FaDiscord, FaReddit } from "react-icons/fa";
import { useEditor, useSelectedLayer } from "@/hooks/use-editor";
import { layerManager } from "@/services/LayerManager";
import ExportModal from "./ExportModal";
import SkinProperties from "./PropertiesSidebar/SkinProperties";
import TextLayerProperties from "./PropertiesSidebar/TextProperties";
import ImageLayerProperties from "./PropertiesSidebar/ImageProperties";
import RotatorLayerProperties from "./PropertiesSidebar/RotatorProperties";
import BarLayerProperties from "./PropertiesSidebar/BarProperties";
import ShapeLayerProperties from "./PropertiesSidebar/ShapeProperties";
import { ModeToggle } from "./mode-toggle";
import UndoRedoButtons from "./UndoRedoButtons";

export function SidebarRight({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const selectedType = useSelectedLayer()?.type;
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
  const panel = (
    <Sidebar
      collapsible="none"
      className={cn(
        "lg:sticky lg:inset-x-auto lg:bottom-auto lg:top-0 lg:z-auto lg:flex lg:h-svh lg:w-[--sidebar-width] lg:border-l lg:border-t-0",
        isPanelOpen
          ? "fixed inset-x-0 bottom-0 z-50 h-[50svh] w-full border-t"
          : "hidden",
      )}
      {...props}
    >
      <SidebarHeader className="h-fit flex flex-row justify-between border-b border-sidebar-border">
        {/* <NavUser user={data.user} /> */}
        <ModeToggle />
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setIsPanelOpen(false)}
        >
          <X />
          <span className="sr-only">Close properties</span>
        </Button>
        <div className="hidden items-center gap-2 lg:flex">
          <UndoRedoButtons />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="w-fit"
                variant="default"
                onClick={() => setIsExportModalOpen(true)}
              >
                Export
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Export Skin</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {/* <DatePicker /> */}
        {selectedCount === 0 && <SkinProperties />}
        {selectedCount > 1 && (
          <p className="p-4 text-sm text-muted-foreground">
            {selectedCount} layers selected. Drag or use the arrow keys to move
            them, Delete to remove them.
          </p>
        )}
        {selectedType === "text" && <TextLayerProperties />}
        {selectedType === "image" && <ImageLayerProperties />}
        {selectedType === "rotator" && <RotatorLayerProperties />}
        {selectedType === "bar" && <BarLayerProperties />}
        {selectedType === "shape" && <ShapeLayerProperties />}
      </SidebarContent>
      <SidebarSeparator />
      <SidebarFooter className="h-fit flex flex-row justify-end border-b border-sidebar-border">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              onClick={() => open("https://www.reddit.com/r/rainmetereditor/")}

              className="hover:text-primary"
            >
              <FaReddit />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Join our Subreddit</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              onClick={() => open("https://discord.gg/tzY82KkS4H")}
              className="hover:text-primary"
            >
              <FaDiscord />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Join our Discord</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              onClick={() =>
                open("https://github.com/kethakav/rainmeter-editor/issues")
              }

              className="hover:text-destructive"
            >
              <Bug />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Report a Bug</p>
          </TooltipContent>
        </Tooltip>
      </SidebarFooter>
    </Sidebar>
  );

  return (
    <>
      {/* Small screens: the sidebars are closed, so their actions go here. */}
      <div className="fixed inset-x-2 top-2 z-40 flex items-center justify-end gap-2 lg:hidden">
        <SidebarTrigger className="mr-auto h-9 w-9 border bg-background md:hidden" />
        <UndoRedoButtons />
        <Button
          variant={isPanelOpen ? "default" : "outline"}
          size="icon"
          onClick={() => setIsPanelOpen((open) => !open)}
        >
          <SlidersHorizontal />
          <span className="sr-only">Properties</span>
        </Button>
        <Button onClick={() => setIsExportModalOpen(true)}>Export</Button>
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
