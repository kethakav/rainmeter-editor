import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { installCloseGuard } from "./services/CloseGuard";
import { installUndoHistory } from "./services/undoRedo";

const render = () => {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  // Outside React so StrictMode's double effects don't register them twice.
  installUndoHistory();
  installCloseGuard().catch((error) =>
    console.error("Could not install the close warning:", error),
  );
};

// `npm run dev` opened in a plain browser: stub the Tauri runtime first.
if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
  import("./dev/tauriBrowserMock").then(({ installTauriBrowserMock }) => {
    installTauriBrowserMock();
    render();
  });
} else {
  render();
}
