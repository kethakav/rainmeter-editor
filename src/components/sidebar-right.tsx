import { useEffect, useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { checkForAppUpdates } from "@/services/CheckForAppUpdates";
import { useToast } from "@/hooks/use-toast";
import { exportSkinToFolder } from "@/services/ExportToINI";
import type { SkinMetadata } from "@/services/SkinIniBuilder";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Button } from "./ui/button";
import { Bug } from "lucide-react";
import { FaDiscord, FaReddit } from "react-icons/fa";
import { useLayerContext } from "@/context/LayerContext";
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
  const { selectedLayer } = useLayerContext();
  const selectedLayerId = selectedLayer?.id;

  useEffect(() => {
    checkForAppUpdates(false);
  }, []);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { toast } = useToast();

  const handleExport = async (
    metadata: SkinMetadata,
    allowScrollResize: boolean,
  ) => {
    try {
      const result = await exportSkinToFolder(metadata, allowScrollResize);
      if (result.status === "cancelled") return false;
      toast({
        title: "Skin exported",
        description: `Saved to ${result.path}. In Rainmeter, choose Refresh all, then load it from Manage.`,
      });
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
  return (
    <Sidebar
      collapsible="none"
      className="sticky hidden lg:flex top-0 h-svh border-l"
      {...props}
    >
      <SidebarHeader className="h-fit flex flex-row justify-between border-b border-sidebar-border">
        {/* <NavUser user={data.user} /> */}
        <ModeToggle />
        <div className="flex items-center gap-2">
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
        {!selectedLayerId && <SkinProperties />}
        {selectedLayerId && selectedLayer.type === "text" && (
          <TextLayerProperties />
        )}
        {selectedLayerId && selectedLayer.type === "image" && (
          <ImageLayerProperties />
        )}
        {selectedLayerId && selectedLayer.type === "rotator" && (
          <RotatorLayerProperties />
        )}
        {selectedLayerId && selectedLayer.type === "bar" && (
          <BarLayerProperties />
        )}
        {selectedLayerId && selectedLayer.type === "shape" && (
          <ShapeLayerProperties />
        )}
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
      <ExportModal
        onExport={handleExport}
        open={isExportModalOpen}
        onOpenChange={setIsExportModalOpen}
      />
    </Sidebar>
  );
}
