import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ExportFormat, platform } from "@/platform";
import type { SkinMetadata } from "@/services/SkinIniBuilder";

interface ExportModalProps {
  /** Resolves true when the skin was exported (the dialog then closes). */
  onExport: (
    metadata: SkinMetadata,
    allowScrollResize: boolean,
    format: ExportFormat,
  ) => Promise<boolean>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ExportSettings extends SkinMetadata {
  allowScrollResize: boolean;
}

// The last values are remembered (per machine) so re-exporting is one click.
const STORAGE_KEY = "rmEditor.exportSettings";
const EMPTY: ExportSettings = {
  name: "",
  author: "",
  version: "",
  description: "",
  allowScrollResize: false,
};

function loadSettings(): ExportSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return { ...EMPTY, ...(saved ?? {}) };
  } catch {
    return EMPTY;
  }
}

function storeSettings(settings: ExportSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable: the fields just won't be remembered.
  }
}

const FIELDS: { key: keyof SkinMetadata; label: string; hint?: string }[] = [
  { key: "name", label: "Name", hint: "Also the skin's folder name" },
  { key: "author", label: "Author" },
  { key: "version", label: "Version" },
  { key: "description", label: "Description" },
];

const FORMAT_LABELS: Record<ExportFormat, string> = {
  folder: "Export",
  zip: "Download .zip",
  rmskin: "Download .rmskin",
};

const DESCRIPTIONS = {
  tauri: "Enter details for your skin, then choose where to create its folder.",
  browser:
    "Enter details for your skin, then download it: a .zip with the skin folder, or a .rmskin that Rainmeter installs when you open it.",
};

const ExportModal: React.FC<ExportModalProps> = ({
  onExport,
  open,
  onOpenChange,
}) => {
  const [settings, setSettings] = useState<ExportSettings>(loadSettings);
  const [exporting, setExporting] = useState(false);
  const nameMissing = settings.name.trim() === "";

  const update = <K extends keyof ExportSettings>(
    key: K,
    value: ExportSettings[K],
  ) => setSettings((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // The clicked button; Enter in a field counts as the first one.
    const { submitter } = e.nativeEvent as SubmitEvent;
    const format = ((submitter as HTMLButtonElement | null)?.value ||
      platform.exportFormats[0]) as ExportFormat;
    if (nameMissing || exporting) return;
    storeSettings(settings);
    setExporting(true);
    try {
      const { allowScrollResize, ...metadata } = settings;
      const exported = await onExport(
        { ...metadata, name: metadata.name.trim() },
        allowScrollResize,
        format,
      );
      if (exported) onOpenChange(false);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[26rem]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Export Rainmeter Skin</DialogTitle>
            <DialogDescription>{DESCRIPTIONS[platform.kind]}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {FIELDS.map(({ key, label, hint }) => (
              // The hint gets its own row under the field, so the label is
              // centered on the field alone.
              <div
                key={key}
                className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-4 sm:gap-y-1"
              >
                <Label htmlFor={`export-${key}`} className="sm:text-right">
                  {label}
                  {key === "name" && (
                    <span className="text-destructive">*</span>
                  )}
                </Label>
                <Input
                  id={`export-${key}`}
                  className="sm:col-span-3"
                  value={settings[key]}
                  onChange={(e) => update(key, e.target.value)}
                  required={key === "name"}
                  autoFocus={key === "name"}
                />
                {hint && (
                  <p className="text-xs sm:col-span-3 sm:col-start-2 text-muted-foreground">
                    {hint}
                  </p>
                )}
              </div>
            ))}
            <Separator />
            <div className="flex items-center justify-center gap-2">
              <Checkbox
                id="allowScrollResize"
                checked={settings.allowScrollResize}
                onCheckedChange={(checked) =>
                  update("allowScrollResize", checked === true)
                }
              />
              <label
                htmlFor="allowScrollResize"
                className="cursor-pointer text-sm font-medium leading-none touch:py-3"
              >
                Allow mouse scroll resize
              </label>
            </div>
          </div>
          {/* Reversed on wide screens, so the first (main) one is rightmost. */}
          <DialogFooter className="flex-col gap-2 sm:flex-row-reverse sm:justify-start sm:space-x-0">
            {platform.exportFormats.map((format, i) => (
              <Button
                key={format}
                type="submit"
                value={format}
                variant={i === 0 ? "default" : "outline"}
                disabled={nameMissing || exporting}
              >
                {exporting && i === 0 ? "Exporting…" : FORMAT_LABELS[format]}
              </Button>
            ))}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ExportModal;
