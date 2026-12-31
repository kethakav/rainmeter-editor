// Single source of truth for the measures each layer type can use.
//
// Each entry has the string ID stored on the layer (`layer.measure`), the label
// shown in the properties panel dropdown, the category it is grouped under, and
// the Rainmeter [Measure] sections it exports. SkinIniBuilder and the
// PropertiesSidebar panels both read these tables, so adding a measure here
// adds it to the UI and the export at once.

export type RainmeterMeasureType =
  | "Time"
  | "Calc"
  | "String"
  | "Plugin"
  | "CPU"
  | "FreeDiskSpace"
  | "PhysicalMemory"
  | "NetIn"
  | "NetOut";

/** One exported [Measure] section. */
export interface MeasureSection {
  type: RainmeterMeasureType;
  name: string;
  options: Record<string, string>;
}

export interface MeasureSettings {
  /** Network speed that counts as 100%, in megabits per second. */
  maxSpeed?: number;
}

/** Builds the [Measure] sections; `base` is "Measure" + layer name. */
type SectionsBuilder = (
  base: string,
  settings?: MeasureSettings,
) => MeasureSection[];

export type MeasureCategory = "time" | "date" | "cpu" | "ram" | "net" | "disk";

export const CATEGORY_NAMES: Record<MeasureCategory, string> = {
  time: "Time",
  date: "Date",
  cpu: "CPU",
  ram: "RAM",
  net: "Network",
  disk: "Disk",
};

interface MeasureDef<C extends string> {
  id: string;
  category: C;
  label: string;
  sections: SectionsBuilder;
}

export interface TextMeasureDef extends MeasureDef<MeasureCategory> {
  /** Text of the String meter; %1 is the measure value. */
  text: string;
  /** How the String meter writes the number. */
  format?: Record<string, string>;
}

export interface RotatorMeasureDef extends MeasureDef<
  Exclude<MeasureCategory, "date">
> {
  /** Rotator ValueRemainder (full turn), for time measures. */
  valueRemainder?: number;
}

export type BarMeasureDef = MeasureDef<
  Exclude<MeasureCategory, "time" | "date">
>;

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

/** Physical memory: used unless `extra` says otherwise. 0% to 100% is its size. */
const ram =
  (extra: Record<string, string> = {}): SectionsBuilder =>
  (base) => [{ type: "PhysicalMemory", name: base, options: { ...extra } }];

/** Traffic of the connection in use, in bytes per second. */
const net =
  (type: "NetIn" | "NetOut"): SectionsBuilder =>
  (base, { maxSpeed } = {}) => [
    {
      type,
      name: base,
      options: {
        Interface: "Best",
        // Rainmeter wants the maximum in bits, although the value is in bytes.
        ...(maxSpeed ? { MaxValue: String(Math.round(maxSpeed * 1e6)) } : {}),
        // Follow a switch between cable and Wi-Fi.
        DynamicVariables: "1",
      },
    },
  ];

/** Percentage of the measure's range, e.g. "45". */
const PERCENT = { Percentual: "1", NumOfDecimals: "0" };
/** Shortened with its unit, e.g. "7.4 G" for 7.4 GB. */
const BYTES = { AutoScale: "1", NumOfDecimals: "1" };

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
    id: "ram-used-percent",
    category: "ram",
    label: "Used RAM (%)",
    sections: ram(),
    text: "%1%",
    format: PERCENT,
  },
  {
    id: "ram-used",
    category: "ram",
    label: "Used RAM",
    sections: ram(),
    text: "%1B",
    format: BYTES,
  },
  {
    id: "ram-free",
    category: "ram",
    label: "Free RAM",
    sections: ram({ InvertMeasure: "1" }),
    text: "%1B",
    format: BYTES,
  },
  {
    id: "ram-total",
    category: "ram",
    label: "Total RAM",
    sections: ram({ Total: "1" }),
    text: "%1B",
    format: BYTES,
  },
  {
    id: "net-download",
    category: "net",
    label: "Download Speed",
    sections: net("NetIn"),
    text: "%1B/s",
    format: BYTES,
  },
  {
    id: "net-upload",
    category: "net",
    label: "Upload Speed",
    sections: net("NetOut"),
    text: "%1B/s",
    format: BYTES,
  },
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
    text: "%1B",
    format: BYTES,
  },
  {
    id: "disk-c-free-space",
    category: "disk",
    label: "Disk C Free Space",
    sections: diskC(),
    text: "%1B",
    format: BYTES,
  },
  {
    id: "disk-c-used-space",
    category: "disk",
    label: "Disk C Used Space",
    sections: diskC({ InvertMeasure: "1" }),
    text: "%1B",
    format: BYTES,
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
    id: "rotator-ram-usage",
    category: "ram",
    label: "Used RAM",
    sections: ram(),
  },
  {
    id: "rotator-net-download",
    category: "net",
    label: "Download Speed",
    sections: net("NetIn"),
  },
  {
    id: "rotator-net-upload",
    category: "net",
    label: "Upload Speed",
    sections: net("NetOut"),
  },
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
  { id: "bar-ram", category: "ram", label: "RAM", sections: ram() },
  {
    id: "bar-net-download",
    category: "net",
    label: "Download Speed",
    sections: net("NetIn"),
  },
  {
    id: "bar-net-upload",
    category: "net",
    label: "Upload Speed",
    sections: net("NetOut"),
  },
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
