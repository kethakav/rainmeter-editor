import { ColorField, OpacityField } from "./ColorField";
import { alignText, turnText } from "@/meters/text";
import { useSelectedMeter } from "@/hooks/use-editor";
import { TEXT_MEASURES, measuresIn } from "@/services/measures";
import React, { useEffect, useState } from "react";
import { localFontManager } from "@/services/LocalFontManager";
import { SingleFontLoad } from "@/services/singleFontLoad";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "../ui/sidebar";
import PropertyInput from "../customUI/PropertyInput";
import { AlignCenter, AlignLeft, AlignRight, Axis3D, Type } from "lucide-react";
import { Button } from "../ui/button";
import { platform } from "@/platform";
import { useToast } from "@/hooks/use-toast";

/** What choosing a measure type (or time/date) selects. */
const FIRST_MEASURE: Record<string, string> = {
  "custom-text": "custom-text",
  "time-date": "time-hour-minute-24",
  time: "time-hour-minute-24",
  date: "date-yyyy-mm-dd",
  cpu: "cpu-average",
  disk: "disk-c-label",
};

const ALIGNMENTS = [
  { align: "left", label: "Align left", Icon: AlignLeft },
  { align: "center", label: "Align center", Icon: AlignCenter },
  { align: "right", label: "Align right", Icon: AlignRight },
] as const;

const TextLayerProperties: React.FC = () => {
  const selected = useSelectedMeter("text");
  const { toast } = useToast();
  const [systemFonts, setSystemFonts] = useState<string[]>([]);

  const loadFonts = async () => {
    try {
      const fonts = await localFontManager.scanLocalFonts();
      // Ensure we have valid font names before updating state
      const validFonts = fonts.filter((font) => font && font.name); // Filter out any null or undefined values
      const fontNames = validFonts.map((font) => font.name);

      setSystemFonts(fontNames);
      return validFonts;
    } catch (error) {
      console.error("Error loading fonts:", error);
      return [];
    }
  };

  useEffect(() => {
    loadFonts();
  }, []);

  if (!selected) return null;
  const { layer, meter, change, setMeasure } = selected;
  const category = TEXT_MEASURES.find((m) => m.id === layer.measure)?.category;
  const measureType =
    category === "time" || category === "date"
      ? "time-date"
      : (category ?? "custom-text");

  const changeFont = async (font: string) => {
    await SingleFontLoad(font);
    change({ font });
  };

  const handleFontUpload = async () => {
    try {
      const uploadedFontPaths = await platform.importFonts();
      if (uploadedFontPaths.length === 0) return;

      const refreshedFonts = await loadFonts();
      const newlyAddedFont = uploadedFontPaths
        .map((path) => refreshedFonts.find((font) => font.path === path))
        .find((font) => font?.name);

      if (!newlyAddedFont) {
        throw new Error(
          "The imported font could not be read. Check that the file is a valid TTF or OTF font.",
        );
      }

      await changeFont(newlyAddedFont.name);
      toast({
        title: "Font added",
        description: `${newlyAddedFont.name} is now selected and available in the font family list.`,
      });
    } catch (error) {
      console.error("Error in handleFontUpload:", error);
      toast({
        title: "Font import failed",
        description:
          error instanceof Error
            ? error.message
            : "The selected font could not be imported.",
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      <SidebarGroup>
        <SidebarGroupLabel>Skin Properties</SidebarGroupLabel>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Transform</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* X Position */}
          <PropertyInput
            id="text-x"
            label="X"
            value={String(meter.x)}
            onChange={(value) => change({ x: Number(value) })}
          />

          {/* Y Position */}
          <PropertyInput
            id="text-y"
            label="Y"
            value={String(meter.y)}
            onChange={(value) => change({ y: Number(value) })}
          />
        </div>
        <div className="flex space-x-4 px-2 py-2">
          {/* Rotation */}
          <PropertyInput
            id="text-rotation"
            label="Rotation"
            icon={Axis3D}
            value={String(meter.angle)}
            onChange={(value) => change(turnText(meter, Number(value)))}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Alignment</SidebarGroupLabel>
        <div className="flex space-x-2 px-2 py-2">
          {ALIGNMENTS.map(({ align, label, Icon }) => (
            <Button
              key={align}
              id={`text-align-${align}`}
              variant={meter.align === align ? "default" : "outline"}
              size="icon"
              className="shadow-none"
              aria-label={label}
              aria-pressed={meter.align === align}
              title={label}
              onClick={() => change(alignText(meter, align))}
            >
              <Icon />
            </Button>
          ))}
        </div>
        <p className="px-2 text-xs text-muted-foreground">
          {meter.align === "left" && "X is the left edge. Text grows right."}
          {meter.align === "center" && "X is the middle. Text grows both ways."}
          {meter.align === "right" && "X is the right edge. Text grows left."}
        </p>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Color</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          <ColorField
            id="text-color"
            value={meter.color}
            onChange={(color) => change({ color })}
          />
          <OpacityField
            id="text-opacity"
            value={meter.opacity}
            onChange={(opacity) => change({ opacity })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Typography</SidebarGroupLabel>
        <div className="flex-col space-y-4 px-2 py-2">
          {/* Source */}
          <Button
            variant="outline"
            onClick={handleFontUpload}
            className="shadow-none"
          >
            Add Your Font File(s)
          </Button>
          {/* Font Family */}
          <Select
            value={meter.font}
            onValueChange={(font) => void changeFont(font)}
          >
            <SelectTrigger id="font-select" className="w-52 shadow-none">
              <SelectValue placeholder="Choose a font" />
            </SelectTrigger>
            <SelectContent>
              {/* Always list the layer's current font (e.g. the bundled
                  default), even if it isn't among the scanned fonts. */}
              {[...new Set([meter.font, ...systemFonts].filter(Boolean))].map(
                (font) => (
                  <SelectItem key={font} value={font}>
                    {font}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
          {/* Font Size */}
          <PropertyInput
            id="text-font-size"
            label="Font Size"
            min={1}
            icon={Type}
            value={String(meter.fontSize)}
            onChange={(value) => change({ fontSize: Number(value) })}
          />
        </div>
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup className="pb-0">
        <SidebarGroupLabel>Measure Type</SidebarGroupLabel>
        <div className="flex space-x-4 px-2 py-2">
          {/* Select Measure Type */}
          <Select
            value={measureType}
            onValueChange={(type) => setMeasure(FIRST_MEASURE[type])}
          >
            <SelectTrigger id="measure-select" className="w-52 shadow-none">
              <SelectValue placeholder="Custom Text" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="custom-text">Custom Text</SelectItem>
              <SelectItem value="time-date">Time/Date</SelectItem>
              <SelectItem value="cpu">CPU</SelectItem>
              <SelectItem value="disk">Disk</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </SidebarGroup>
      {measureType === "time-date" && (
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Time/Date</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Measure Category */}
            <Select
              value={category}
              onValueChange={(type) => setMeasure(FIRST_MEASURE[type])}
            >
              <SelectTrigger id="category-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="time">Time</SelectItem>
                <SelectItem value="date">Date</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {category === "time" && (
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Time Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Time Measure */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="time-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Time Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(TEXT_MEASURES, "time").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {category === "date" && (
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Date Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Date Measure */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="date-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Date Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(TEXT_MEASURES, "date").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {measureType === "cpu" && (
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>CPU Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select CPU Measure */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="cpu-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select CPU Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(TEXT_MEASURES, "cpu").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
      {measureType === "disk" && (
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Disk Measure</SidebarGroupLabel>
          <div className="flex space-x-4 px-2 py-2">
            {/* Select Disk Measure */}
            <Select value={layer.measure} onValueChange={setMeasure}>
              <SelectTrigger id="disk-select" className="w-52 shadow-none">
                <SelectValue placeholder="Select Disk Measure" />
              </SelectTrigger>
              <SelectContent>
                {measuresIn(TEXT_MEASURES, "disk").map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SidebarGroup>
      )}
    </div>
  );
};

export default TextLayerProperties;
