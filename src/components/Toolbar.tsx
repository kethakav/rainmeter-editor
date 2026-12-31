import React, { useState, useEffect } from "react";
import BarButton from "./BarButton";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { layerManager } from "@/services/LayerManager";
import { TOOL_SHORTCUTS } from "@/services/keyboardShortcuts";
import {
  ChartNoAxesColumn,
  CircleGauge,
  Image,
  MousePointer,
  Type,
  Square,
  Circle,
  Triangle,
  Slash,
  Shapes,
} from "lucide-react";

const Toolbar: React.FC = () => {
  const [selectedTool, setSelectedTool] = useState<string>("select");
  const [selectedShapeType, setSelectedShapeType] = useState<string>("rect");

  useEffect(() => {
    // Update the selected tool when it changes
    const handleToolChange = () => {
      setSelectedTool(layerManager.activeTool);
    };

    return layerManager.subscribeToToolChanges(handleToolChange);
  }, []);

  const handleSelectTool = () => {
    layerManager.setActiveTool("select");
  };

  const handleAddText = () => {
    layerManager.setActiveTool("text");
  };

  const handleAddImage = () => {
    layerManager.setActiveTool("image");
  };

  const handleAddRotator = () => {
    layerManager.setActiveTool("rotator");
  };

  const handleAddBar = () => {
    layerManager.setActiveTool("bar");
  };

  const handleAddShape = (
    shapeType: "rect" | "circle" | "triangle" | "line",
  ) => {
    setSelectedShapeType(shapeType);
    layerManager.setShapeSubType(shapeType);
    layerManager.setActiveTool("shape");
  };

  const isSelected = (tool: string) => selectedTool === tool;

  const shapeIcon = () => {
    switch (selectedShapeType) {
      case "rect":
        return <Square />;
      case "circle":
        return <Circle />;
      case "triangle":
        return <Triangle />;
      case "line":
        return <Slash />;
      default:
        return <Shapes />;
    }
  };

  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label="Tools"
        className="floating flex items-center gap-0.5 rounded-panel p-[0.3125rem] col-start-2"
      >
        <BarButton
          label="Select"
          tooltip={`Select Tool (${TOOL_SHORTCUTS.select})`}
          pressed={isSelected("select")}
          onClick={handleSelectTool}
        >
          <MousePointer />
        </BarButton>
        <BarButton
          label="Text"
          tooltip={`Text Tool (${TOOL_SHORTCUTS.text})`}
          pressed={isSelected("text")}
          onClick={handleAddText}
        >
          <Type />
        </BarButton>
        <BarButton
          label="Image"
          tooltip={`Image Tool (${TOOL_SHORTCUTS.image})`}
          pressed={isSelected("image")}
          onClick={handleAddImage}
        >
          <Image />
        </BarButton>

        <DropdownMenu>
          <BarButton
            label="Shape"
            tooltip={`Shape Tool (${TOOL_SHORTCUTS.shape})`}
            pressed={isSelected("shape")}
            wrap={(button) => (
              <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
            )}
            className="relative"
          >
            {shapeIcon()}
            {/* A small corner mark: this button opens a menu. */}
            <span className="absolute bottom-[7px] right-[7px] border-[2.5px] border-transparent border-b-current border-r-current opacity-60 touch:bottom-2 touch:right-2" />
          </BarButton>
          <DropdownMenuContent
            align="center"
            side="top"
            sideOffset={10}
            className="min-w-[150px]"
          >
            <DropdownMenuItem
              onClick={() => handleAddShape("rect")}
              className="gap-2"
            >
              <Square />
              Rectangle
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleAddShape("circle")}
              className="gap-2"
            >
              <Circle />
              Circle
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleAddShape("triangle")}
              className="gap-2"
            >
              <Triangle />
              Triangle
            </DropdownMenuItem>
            {/* The line tool is currently not working properly. Fix this later */}
            {/* <DropdownMenuItem onClick={() => handleAddShape('line')} className="gap-2">
                  <Slash />
                  Line
                </DropdownMenuItem> */}
          </DropdownMenuContent>
        </DropdownMenu>

        <BarButton
          label="Rotator"
          tooltip={`Rotator Tool (${TOOL_SHORTCUTS.rotator})`}
          pressed={isSelected("rotator")}
          onClick={handleAddRotator}
        >
          <CircleGauge />
        </BarButton>
        <BarButton
          label="Bar"
          tooltip={`Bar Tool (${TOOL_SHORTCUTS.bar})`}
          pressed={isSelected("bar")}
          onClick={handleAddBar}
        >
          <ChartNoAxesColumn />
        </BarButton>
      </div>
    </TooltipProvider>
  );
};

export default Toolbar;
