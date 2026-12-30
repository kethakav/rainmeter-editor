// React's view of LayerManager.
import { useSyncExternalStore } from "react";
import type { Meter } from "@/meters";
import { layerManager } from "@/services/LayerManager";
import type { LayerConfig } from "@/types/layers";

/** Re-renders when the selected value changes. It must be a stable reference. */
export function useEditor<T>(read: () => T): T {
  return useSyncExternalStore(layerManager.subscribe, read);
}

/** The selected layer if exactly one is selected. */
export const useSelectedLayer = () =>
  useEditor(() => layerManager.getSelectedLayer());

export interface SelectedMeter<M extends Meter> {
  layer: LayerConfig;
  meter: M;
  change: (values: Partial<Omit<M, "type">>) => void;
  setMeasure: (measure: string) => void;
}

/** The selected layer's data for a panel, or null if it's of another type. */
export function useSelectedMeter<T extends Meter["type"]>(
  type: T,
): SelectedMeter<Extract<Meter, { type: T }>> | null {
  const layer = useSelectedLayer();
  if (layer?.meter.type !== type) return null;
  return {
    layer,
    meter: layer.meter as Extract<Meter, { type: T }>,
    change: (values) =>
      layerManager.updateMeter(layer.id, values as Partial<Meter>),
    setMeasure: (measure) => layerManager.setMeasure(layer.id, measure),
  };
}
