import React, { useState, useEffect } from "react";
import { Button } from "./ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { layerManager } from "@/services/LayerManager";
import { TOOL_SHORTCUTS } from "@/services/keyboardShortcuts";
import {
  CircleGauge,
  Image,
  Minus,
  MousePointer,
  Type,
  Square,
  Circle,
  Triangle,
  Slash,
  Shapes,
  ChevronDown,
} from "lucide-react";

/** Round buttons; a little smaller where six of them wouldn't fit. */
const TOOL =
  "h-9 w-9 touch:h-11 touch:w-11 max-[359px]:touch:h-10 max-[359px]:touch:w-10";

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
        className="floating flex items-center gap-0.5 rounded-full p-[0.3125rem]"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isSelected("select") ? "default" : "ghost"}
              aria-pressed={isSelected("select")}
              size="icon"
              className={TOOL}
              onClick={handleSelectTool}
            >
              <MousePointer />
              <span className="sr-only">Select</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Select Tool ({TOOL_SHORTCUTS.select})</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={handleAddText}
              variant={isSelected("text") ? "default" : "ghost"}
              aria-pressed={isSelected("text")}
              size="icon"
              className={TOOL}
            >
              <Type />
              <span className="sr-only">Text</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Text Tool ({TOOL_SHORTCUTS.text})</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={handleAddImage}
              variant={isSelected("image") ? "default" : "ghost"}
              aria-pressed={isSelected("image")}
              size="icon"
              className={TOOL}
            >
              <Image />
              <span className="sr-only">Image</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Image Tool ({TOOL_SHORTCUTS.image})</p>
          </TooltipContent>
        </Tooltip>

        {/* Shape Tool with dropdown */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  variant={isSelected("shape") ? "default" : "ghost"}
                  aria-pressed={isSelected("shape")}
                  className="h-9 gap-[3px] px-3 touch:h-11 touch:[&_svg:first-child]:size-5 max-[359px]:touch:h-10"
                >
                  {shapeIcon()}
                  <ChevronDown className="opacity-60" />
                  <span className="sr-only">Shape</span>
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>
              <p>Shape Tool ({TOOL_SHORTCUTS.shape})</p>
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            align="center"
            side="top"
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

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={handleAddRotator}
              variant={isSelected("rotator") ? "default" : "ghost"}
              aria-pressed={isSelected("rotator")}
              size="icon"
              className={TOOL}
            >
              <CircleGauge />
              <span className="sr-only">Rotator</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Rotator Tool ({TOOL_SHORTCUTS.rotator})</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={handleAddBar}
              variant={isSelected("bar") ? "default" : "ghost"}
              aria-pressed={isSelected("bar")}
              size="icon"
              className={TOOL}
            >
              <Minus />
              <span className="sr-only">Bar</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Bar Tool ({TOOL_SHORTCUTS.bar})</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};

export default Toolbar;
