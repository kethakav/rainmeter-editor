import Layout from "./components/Layout";
import "./index.css";
import { LayerProvider } from "./context/LayerContext";
import { ThemeProvider } from "./components/theme-provider";

function App() {
  return (
    <ThemeProvider>
      <LayerProvider>
        <Layout />
      </LayerProvider>
    </ThemeProvider>
  );
}

export default App;
