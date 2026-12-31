import { SidebarGroup, SidebarGroupLabel } from "../ui/sidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import PropertyInput from "../customUI/PropertyInput";

/** A labelled dropdown filling the panel's width. */
export const SelectField: React.FC<{
  id: string;
  label: string;
  value: string | undefined;
  options: readonly { id: string; label: string }[];
  onChange: (id: string) => void;
}> = ({ id, label, value, options, onChange }) => (
  <SidebarGroup className="py-0">
    <SidebarGroupLabel>{label}</SidebarGroupLabel>
    <div className="flex space-x-4 px-2 py-2">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-label={label} className="w-52 shadow-none">
          <SelectValue placeholder={`Select ${label}`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  </SidebarGroup>
);

/** Network speed that counts as 100%. */
export const MaxSpeedField: React.FC<{
  value: number;
  onChange: (value: number) => void;
}> = ({ value, onChange }) => (
  <SidebarGroup className="py-0">
    <SidebarGroupLabel>Full at (Mbps)</SidebarGroupLabel>
    <div className="px-2 py-2">
      <PropertyInput
        id="measure-max-speed"
        label="Mbps"
        min={1}
        value={String(value)}
        onChange={(speed) => onChange(Number(speed))}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        Your connection&apos;s top speed. Faster traffic shows as full.
      </p>
    </div>
  </SidebarGroup>
);
