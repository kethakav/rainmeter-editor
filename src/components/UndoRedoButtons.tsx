import React, { useEffect, useState } from "react";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "./ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import {
  getUndoState,
  redo,
  subscribeToUndoState,
  undo,
} from "@/services/undoRedo";

// Undo/Redo pair for the action row above the properties panel.
const UndoRedoButtons: React.FC = () => {
  const [{ canUndo, canRedo }, setUndoState] = useState(getUndoState);
  useEffect(() => subscribeToUndoState(() => setUndoState(getUndoState())), []);

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void undo()}
            disabled={!canUndo}
          >
            <Undo2 />
            <span className="sr-only">Undo</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Undo (Ctrl+Z)</p>
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void redo()}
            disabled={!canRedo}
          >
            <Redo2 />
            <span className="sr-only">Redo</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Redo (Ctrl+Y)</p>
        </TooltipContent>
      </Tooltip>
    </div>
  );
};

export default UndoRedoButtons;
