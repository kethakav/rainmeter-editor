import React from "react";
import { Button, ButtonProps } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** The size of every button in the bottom bars; smaller on tiny phones. */
const BAR_BUTTON =
  "h-9 w-9 touch:h-11 touch:w-11 max-[359px]:touch:h-10 max-[359px]:touch:w-10";

interface BarButtonProps extends ButtonProps {
  label: string;
  tooltip: string;
  /** Set for tools, which stay pressed while they are active. */
  pressed?: boolean;
  /** Goes around the button, for one that opens a menu. */
  wrap?: (button: React.ReactElement) => React.ReactElement;
}

/** A round button of the bottom bars, with its tooltip. */
const BarButton: React.FC<BarButtonProps> = ({
  label,
  tooltip,
  pressed,
  wrap = (button) => button,
  className,
  children,
  ...props
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      {wrap(
        <Button
          variant={pressed ? "default" : "ghost"}
          aria-pressed={pressed}
          size="icon"
          className={cn(BAR_BUTTON, className)}
          {...props}
        >
          {children}
          <span className="sr-only">{label}</span>
        </Button>,
      )}
    </TooltipTrigger>
    <TooltipContent side="top">
      <p>{tooltip}</p>
    </TooltipContent>
  </Tooltip>
);

export default BarButton;
