// Single source of truth for the measures each layer type can use.
//
// Each entry has the string ID stored on the layer (`layer.measure`), the label
// shown in the properties panel dropdown, the category it is grouped under, and
// the Rainmeter [Measure] sections it exports. SkinIniBuilder and the
// PropertiesSidebar panels both read these tables, so adding a measure here
// adds it to the UI and the export at once.

export type RainmeterMeasureType =
  "Time" | "Calc" | "String" | "Plugin" | "CPU" | "FreeDiskSpace";

/** One exported [Measure] section. */
export interface MeasureSection {
  type: RainmeterMeasureType;
  name: string;
  options: Record<string, string>;
}

/** Builds the [Measure] sections; `base` is "Measure" + layer name. */
type SectionsBuilder = (base: string) => MeasureSection[];

interface MeasureDef<C extends string> {
  id: string;
  category: C;
  label: string;
  sections: SectionsBuilder;
}

export interface TextMeasureDef extends MeasureDef<
  "time" | "date" | "cpu" | "disk"
> {
  /** Text of the String meter; %1 is the measure value. */
  text: string;
}

export interface RotatorMeasureDef extends MeasureDef<"time" | "cpu" | "disk"> {
  /** Rotator ValueRemainder (full turn), for time measures. */
  valueRemainder?: number;
}

export type BarMeasureDef = MeasureDef<"cpu" | "disk">;

// ---- Section builders -------------------------------------------------------

const time =
  (format?: string): SectionsBuilder =>
  (base) => [
    {
      type: "Time",
      name: base,
      options: format ? { Format: format } : ({} as Record<string, string>),
    },
  ];

const cpu =
  (core?: number): SectionsBuilder =>
  (base) => [
    {
      type: "CPU",
      name: base,
      options: core
        ? { Processor: String(core) }
        : ({} as Record<string, string>),
    },
  ];

const diskC =
  (extra: Record<string, string> = {}): SectionsBuilder =>
  (base) => [
    {
      type: "FreeDiskSpace",
      name: base,
      options: { Drive: "C:", ...extra, UpdateDivider: "5" },
    },
  ];

/** Used / total for drive C:, as a 0..1 Calc measure named `base`. */
const diskCUsage: SectionsBuilder = (base) => [
  ...diskC({ Total: "1" })(base + "Total"),
  ...diskC({ InvertMeasure: "1" })(base + "Used"),
  {
    type: "Calc",
    name: base,
    options: {
      Formula: base + "Used / " + base + "Total",
      UpdateDivider: "5",
    },
  },
];

const CORES = [1, 2, 3, 4, 5, 6, 7, 8];

// ---- Text (String meter) ----------------------------------------------------

export const TEXT_MEASURES: TextMeasureDef[] = [
  ...(
    [
      ["date-yyyy-mm-dd", "2025-01-01 (yyyy-mm-dd)", "%F"],
      ["date-mm-dd-yy", "01/01/25 (mm/dd/yy)", "%D"],
      ["date-month-number", "01 (Month Number)", "%m"],
      ["date-month-full", "January (Month Name Full)", "%B"],
      ["date-month-short", "Jan (Month Name Short)", "%b"],
      ["date-day-number", "01 (Day Number)", "%d"],
      ["date-day-full", "Monday (Day Name Full)", "%A"],
      ["date-day-short", "Mon (Day Name Short)", "%a"],
      ["date-year-short", "25 (Year Short)", "%g"],
      ["date-year-full", "2025 (Year Full)", "%G"],
    ] as const
  ).map(([id, label, format]) => ({
    id,
    category: "date" as const,
    label,
    sections: time(format),
    text: "%1",
  })),
  ...(
    [
      ["time-hour-minute-24", "15:15 (Time 24 hr)", "%H:%M"],
      ["time-hour-minute-12", "03:15 PM (Time 12 hr)", "%I:%M %p"],
      ["time-hour-24", "15 (Hour 24 hr)", "%H"],
      ["time-hour-12", "03 (Hour 12 hr)", "%I"],
      ["time-minute", "30 (Minute)", "%M"],
      ["time-second", "45 (Second)", "%S"],
      ["time-am-pm", "PM (AM / PM Indicator)", "%p"],
    ] as const
  ).map(([id, label, format]) => ({
    id,
    category: "time" as const,
    label,
    sections: time(format),
    text: "%1",
  })),
  {
    id: "cpu-average",
    category: "cpu",
    label: "Average CPU Usage",
    sections: cpu(),
    text: "%1%",
  },
  ...CORES.map((n) => ({
    id: `cpu-core-${n}`,
    category: "cpu" as const,
    label: `Core ${n} Usage`,
    sections: cpu(n),
    text: "%1%",
  })),
  {
    id: "disk-c-label",
    category: "disk",
    label: "Disk C Label",
    sections: diskC({ Label: "1" }),
    text: "%1",
  },
  {
    id: "disk-c-total-space",
    category: "disk",
    label: "Disk C Total Space",
    sections: diskC({ Total: "1" }),
    text: "%1 B",
  },
  {
    id: "disk-c-free-space",
    category: "disk",
    label: "Disk C Free Space",
    sections: diskC(),
    text: "%1 B",
  },
  {
    id: "disk-c-used-space",
    category: "disk",
    label: "Disk C Used Space",
    sections: diskC({ InvertMeasure: "1" }),
    text: "%1 B",
  },
];

// ---- Rotator ----------------------------------------------------------------

export const ROTATOR_MEASURES: RotatorMeasureDef[] = [
  {
    id: "rotator-time-second",
    category: "time",
    label: "Seconds",
    sections: time(),
    valueRemainder: 60,
  },
  {
    id: "rotator-time-minute",
    category: "time",
    label: "Minutes",
    sections: time(),
    valueRemainder: 3600,
  },
  {
    id: "rotator-time-hour",
    category: "time",
    label: "Hours",
    sections: time(),
    valueRemainder: 43200,
  },
  {
    id: "rotator-cpu-average",
    category: "cpu",
    label: "Average CPU Usage",
    sections: cpu(),
  },
  ...CORES.map((n) => ({
    id: `rotator-cpu-core-${n}`,
    category: "cpu" as const,
    label: `Core ${n} Usage`,
    sections: cpu(n),
  })),
  {
    id: "rotator-disk-c-usage",
    category: "disk",
    label: "Disk C Usage",
    sections: diskCUsage,
  },
];

// ---- Bar --------------------------------------------------------------------

export const BAR_MEASURES: BarMeasureDef[] = [
  { id: "bar-cpu", category: "cpu", label: "CPU", sections: cpu() },
  {
    id: "bar-disk",
    category: "disk",
    label: "Disk",
    sections: diskC({ InvertMeasure: "1" }),
  },
];

// ---- Lookup -----------------------------------------------------------------

const byId = <T extends { id: string }>(defs: T[]) =>
  new Map(defs.map((d) => [d.id, d]));

const textById = byId(TEXT_MEASURES);
const rotatorById = byId(ROTATOR_MEASURES);
const barById = byId(BAR_MEASURES);

export const findTextMeasure = (id: string) => textById.get(id);
export const findRotatorMeasure = (id: string) => rotatorById.get(id);
export const findBarMeasure = (id: string) => barById.get(id);

/** Measures of one category, in dropdown order. */
export const measuresIn = <T extends { category: string }>(
  defs: T[],
  category: T["category"],
) => defs.filter((d) => d.category === category);
