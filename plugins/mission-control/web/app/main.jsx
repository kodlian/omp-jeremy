import { createRoot } from "react-dom/client";
import { Toaster } from "omp-web-design-system/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BoardProvider, LS, applyTheme, decodeTheme, syncScheme, useScheme } from "./store.jsx";
import { App } from "./App.jsx";
import "./app.css";
syncScheme();
applyTheme(decodeTheme(LS.get("theme")));


function Root() {
  return (
    <TooltipProvider delay={400}>
      <BoardProvider>
        <App />
      </BoardProvider>
      <Toaster theme={useScheme()} position="bottom-center" />
    </TooltipProvider>
  );
}

createRoot(document.getElementById("root")).render(<Root />);
