import React, { useState } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

interface PropertyInputProps {
  id: string;
  /** Shown in the field, unless there is an icon. */
  label: string;
  /** Full name for screen readers and the icon's tooltip, if not `label`. */
  name?: string;
  icon?: LucideIcon;
  /** Unit after the number. */
  suffix?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** Lowest allowed value; smaller input is raised to it when the field loses focus. */
  min?: number;
  /** Highest allowed value; larger input is lowered to it when the field loses focus. */
  max?: number;
}

const isNumber = (text: string) =>
  text.trim() !== "" && Number.isFinite(Number(text));

// Show at most 2 decimals (e.g. 316.4999 -> 316.5), leave non-numbers as-is
const formatValue = (value: string) =>
  isNumber(value) ? String(Math.round(Number(value) * 100) / 100) : value;

// Numeric property field. Only valid numbers within [min, max] reach onChange.
// On blur, out-of-range numbers are clamped and anything else is reverted.
// ArrowUp/ArrowDown step the value (Shift: 10, Alt: 0.1) and Enter commits.
const PropertyInput: React.FC<PropertyInputProps> = ({
  id,
  label,
  name = label,
  icon: Icon,
  suffix,
  value,
  onChange,
  className,
  min = -Infinity,
  max = Infinity,
}) => {
  // While focused the field shows what the user typed; otherwise it follows
  // `value` (canvas drags, layer switches).
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState("");
  const draft = focused ? typed : formatValue(value);

  const inRange = (text: string) =>
    isNumber(text) && Number(text) >= min && Number(text) <= max;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  const commit = (text: string) => {
    setTyped(text);
    if (inRange(text)) onChange(text.trim());
  };

  const handleBlur = () => {
    if (isNumber(typed) && !inRange(typed)) {
      onChange(String(clamp(Number(typed))));
    }
    setFocused(false);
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
      commit(String(clamp(Math.round(next * 100) / 100)));
    }
  };

  return (
    <div className={cn("field gap-2 pl-2.5", className)}>
      {Icon ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <label htmlFor={id} className="shrink-0 text-muted-foreground">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">{name}</span>
            </label>
          </TooltipTrigger>
          <TooltipContent>{name}</TooltipContent>
        </Tooltip>
      ) : (
        <label
          htmlFor={id}
          className="shrink-0 text-xs text-muted-foreground touch:text-sm"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        aria-label={name}
        inputMode="decimal"
        autoComplete="off"
        value={draft}
        onChange={(e) => commit(e.target.value)}
        onFocus={() => {
          setTyped(formatValue(value));
          setFocused(true);
        }}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        aria-invalid={!inRange(draft)}
        className={cn(
          "h-full w-full min-w-0 bg-transparent pr-1 text-xs tabular-nums outline-none touch:text-base",
          !inRange(draft) && "text-destructive",
        )}
      />
      {suffix && (
        <span
          aria-hidden="true"
          className="shrink-0 pr-2.5 text-xs text-muted-foreground touch:text-sm"
        >
          {suffix}
        </span>
      )}
    </div>
  );
};

export default PropertyInput;
