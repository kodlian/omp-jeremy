import { createRoot } from "react-dom/client";
import { Toaster } from "omp-web-design-system/ui/sonner";
import "./styles.css";
import { App } from "./App.jsx";
import { ReviewProvider } from "./context.jsx";
import { createReview } from "./review.js";
import { syncScheme, useScheme } from "./scheme.js";

const review = createReview();

syncScheme();
document.getElementById("appearance").addEventListener("load", () => {
  syncScheme();
  review.diff?.syncFontSize();
});

function Root() {
  return (
    <ReviewProvider review={review}>
      <App />
      <Toaster theme={useScheme()} position="bottom-center" />
    </ReviewProvider>
  );
}

createRoot(document.getElementById("root")).render(<Root />);
review.start();
