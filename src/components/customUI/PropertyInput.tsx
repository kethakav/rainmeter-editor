import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LucideIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

interface PropertyInputProps {
  id: string;
  label: string;
  icon?: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const isNumber = (text: string) =>
  text.trim() !== "" && Number.isFinite(Number(text));

// Show at most 2 decimals (e.g. 316.4999 -> 316.5), leave non-numbers as-is
const formatValue = (value: string) =>
  isNumber(value) ? String(Math.round(Number(value) * 100) / 100) : value;

// Numeric property field. Only valid numbers reach onChange; anything else is
// reverted when the field loses focus. ArrowUp/ArrowDown step the value
// (Shift: 10, Alt: 0.1) and Enter commits.
const PropertyInput: React.FC<PropertyInputProps> = ({
  id,
  label,
  icon: Icon,
  value,
  onChange,
  className,
}) => {
  // While focused the field shows what the user typed; otherwise it follows
  // `value` (canvas drags, layer switches).
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState("");
  const draft = focused ? typed : formatValue(value);

  const commit = (text: string) => {
    setTyped(text);
    if (isNumber(text)) onChange(text.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
      return;
    }
    if (e.key === "Escape") {
      e.currentTarget.blur();
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const step = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
      const base = isNumber(draft) ? Number(draft) : Number(value) || 0;
      const next = base + (e.key === "ArrowUp" ? step : -step);
      commit(String(Math.round(next * 100) / 100));
    }
  };

  return (
    <TooltipProvider>
      <div
        className={`flex space-x-2 items-center rounded-md border border-input pl-2 w-24 ${className}`}
      >
        {Icon ? (
          <div>
            <Tooltip>
              <TooltipTrigger>
                <Icon className="text-xs h-3.5 w-3.5 mt-1.5" />
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <Label className="text-xs" htmlFor={id}>
            {label}
          </Label>
        )}
        <Input
          id={id}
          placeholder={label}
          inputMode="decimal"
          value={draft}
          onChange={(e) => commit(e.target.value)}
          onFocus={() => {
            setTyped(formatValue(value));
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
          aria-invalid={!isNumber(draft)}
          className={`w-16 h-8 border-none shadow-none pl-0 mb-0.5 focus-visible:ring-transparent ${
            isNumber(draft) ? "" : "text-destructive"
          }`}
        />
      </div>
    </TooltipProvider>
  );
};

export default PropertyInput;
