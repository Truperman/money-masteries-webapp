import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Shell } from "./Shell";
import { Checklist } from "./pages/Checklist";
import { Checkout } from "./pages/Checkout";
import { Dashboard } from "./pages/Dashboard";
import { Guide } from "./pages/Guide";
import { Landing } from "./pages/Landing";
import { Onboarding } from "./pages/Onboarding";
import { Recommend } from "./pages/Recommend";
import { Setup } from "./pages/Setup";
import { Terms } from "./pages/Terms";

/* The admin preview shows cost and billing figures members must not see, so the public
   build leaves it out. Run the dev server, or build with VITE_TM_ADMIN=1, to open it. */
const Admin =
  import.meta.env.DEV || import.meta.env.VITE_TM_ADMIN === "1"
    ? lazy(() => import("./pages/Admin").then((page) => ({ default: page.Admin })))
    : null;

export function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/recommendation" element={<Recommend />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/checklist" element={<Checklist />} />
        <Route path="/dashboard" element={<Dashboard />} />
        {Admin ? (
          <Route
            path="/admin"
            element={
              <Suspense fallback={null}>
                <Admin />
              </Suspense>
            }
          />
        ) : null}
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Landing />} />
      </Routes>
    </Shell>
  );
}
