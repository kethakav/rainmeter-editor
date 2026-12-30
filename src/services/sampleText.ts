// What a text layer shows in the editor for each measure, where there is no
// live value.
const SAMPLES: Record<string, string> = {
  "custom-text": "Custom Text",
  "time-hour-minute-24": "15:15",
  "time-hour-minute-12": "03:15 PM",
  "time-hour-24": "15",
  "time-hour-12": "03",
  "time-minute": "30",
  "time-second": "45",
  "time-am-pm": "PM",
  "date-yyyy-mm-dd": "2025-01-01",
  "date-mm-dd-yy": "01/01/25",
  "date-month-number": "01",
  "date-month-full": "January",
  "date-month-short": "Jan",
  "date-day-number": "01",
  "date-day-full": "Monday",
  "date-day-short": "Mon",
  "date-year-short": "25",
  "date-year-full": "2025",
  "cpu-average": "69%",
  "cpu-core-1": "10%",
  "cpu-core-2": "20%",
  "cpu-core-3": "30%",
  "cpu-core-4": "40%",
  "cpu-core-5": "50%",
  "cpu-core-6": "60%",
  "cpu-core-7": "70%",
  "cpu-core-8": "80%",
  "disk-c-label": "Windows",
  "disk-c-total-space": "123456789 B",
  "disk-c-free-space": "123456789 B",
  "disk-c-used-space": "123456789 B",
};

export const sampleText = (measure: string): string | undefined =>
  SAMPLES[measure];
