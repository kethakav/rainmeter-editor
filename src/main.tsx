import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initPlatform, platform } from "./platform";
import { installAutosave } from "./services/autosave";
import { layerManager } from "./services/LayerManager";
import { installUndoHistory } from "./services/undoRedo";

initPlatform().then(() => {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  // Outside React so StrictMode's double effects don't register them twice.
  installUndoHistory();
  installAutosave();
  platform
    .installCloseGuard(() => layerManager.hasUnsavedChanges())
    .catch((error) =>
      console.error("Could not install the close warning:", error),
    );
});
