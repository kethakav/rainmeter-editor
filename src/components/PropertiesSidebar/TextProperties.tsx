import React, { useEffect, useState } from "react";
import {
  ALargeSmall,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Plus,
} from "lucide-react";
import { useSelectedMeter } from "@/hooks/use-editor";
import { useToast } from "@/hooks/use-toast";
import { alignText, turnText } from "@/meters/text";
import { platform } from "@/platform";
import { localFontManager } from "@/services/LocalFontManager";
import { CATEGORY_NAMES, TEXT_MEASURES, measuresIn } from "@/services/measures";
import { SingleFontLoad } from "@/services/singleFontLoad";
import PropertyInput from "../customUI/PropertyInput";
import { ColorField, OpacityField } from "./ColorField";
import { AngleField, PositionFields } from "./FrameFields";
import { SelectField } from "./MeasureFields";
import { FieldPair, Hint, Section } from "./Section";

/** What choosing a measure type (or time/date) selects. */
const FIRST_MEASURE: Record<string, string> = {
  "custom-text": "custom-text",
  "time-date": "time-hour-minute-24",
  time: "time-hour-minute-24",
  date: "date-yyyy-mm-dd",
  cpu: "cpu-average",
  ram: "ram-used-percent",
  net: "net-download",
  disk: "disk-c-label",
};

const MEASURE_TYPES = [
  { id: "custom-text", label: "Custom text" },
  { id: "time-date", label: "Time or date" },
  { id: "cpu", label: CATEGORY_NAMES.cpu },
  { id: "ram", label: CATEGORY_NAMES.ram },
  { id: "net", label: CATEGORY_NAMES.net },
  { id: "disk", label: CATEGORY_NAMES.disk },
];

const TIME_OR_DATE = [
  { id: "time", label: CATEGORY_NAMES.time },
  { id: "date", label: CATEGORY_NAMES.date },
];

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
    <>
      <Section label="Shows">
        <SelectField
          id="measure-select"
          label="Measure type"
          value={measureType}
          options={MEASURE_TYPES}
          onChange={(type) => setMeasure(FIRST_MEASURE[type])}
        />
        {measureType === "time-date" && (
          <SelectField
            id="category-select"
            label="Time or date"
            value={category}
            options={TIME_OR_DATE}
            onChange={(type) => setMeasure(FIRST_MEASURE[type])}
          />
        )}
        {category && (
          <SelectField
            id={`${category}-select`}
            label={`${CATEGORY_NAMES[category]} measure`}
            value={layer.measure}
            options={measuresIn(TEXT_MEASURES, category)}
            onChange={setMeasure}
          />
        )}
      </Section>
      <Section label="Font">
        <SelectField
          id="font-select"
          label="Font"
          value={meter.font}
          // Always list the layer's current font (e.g. the bundled default),
          // even if it isn't among the scanned fonts.
          options={[
            ...new Set([meter.font, ...systemFonts].filter(Boolean)),
          ].map((font) => ({ id: font, label: font }))}
          onChange={(font) => void changeFont(font)}
        />
        <FieldPair>
          <PropertyInput
            id="text-font-size"
            label="Font size"
            min={1}
            icon={ALargeSmall}
            value={String(meter.fontSize)}
            onChange={(value) => change({ fontSize: Number(value) })}
          />
          <button
            type="button"
            title="Add your own font files"
            onClick={handleFontUpload}
            className="field justify-center gap-2 whitespace-nowrap bg-secondary text-xs font-medium touch:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Add font
          </button>
        </FieldPair>
      </Section>
      <Section label="Color">
        <FieldPair>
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
        </FieldPair>
      </Section>
      <Section label="Position">
        <PositionFields prefix="text" value={meter} onChange={change} />
        <FieldPair>
          <AngleField
            prefix="text"
            value={meter.angle}
            onChange={(angle) => change(turnText(meter, angle))}
          />
          <div
            role="group"
            aria-label="Alignment"
            className="flex h-9 gap-0.5 rounded-lg bg-muted p-0.5 touch:h-11"
          >
            {ALIGNMENTS.map(({ align, label, Icon }) => (
              <button
                key={align}
                type="button"
                id={`text-align-${align}`}
                className="flex flex-1 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                aria-label={label}
                aria-pressed={meter.align === align}
                title={label}
                onClick={() => change(alignText(meter, align))}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </FieldPair>
        <Hint>
          {meter.align === "left" && "X is the left edge. Text grows right."}
          {meter.align === "center" && "X is the middle. Text grows both ways."}
          {meter.align === "right" && "X is the right edge. Text grows left."}
        </Hint>
      </Section>
    </>
  );
};

export default TextLayerProperties;
