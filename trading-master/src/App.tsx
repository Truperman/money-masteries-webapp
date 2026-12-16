import { Route, Routes } from "react-router-dom";
import { Shell } from "./Shell";
import { Admin } from "./pages/Admin";
import { Checklist } from "./pages/Checklist";
import { Checkout } from "./pages/Checkout";
import { Dashboard } from "./pages/Dashboard";
import { Guide } from "./pages/Guide";
import { Landing } from "./pages/Landing";
import { Onboarding } from "./pages/Onboarding";
import { Recommend } from "./pages/Recommend";
import { Terms } from "./pages/Terms";

export function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/recommendation" element={<Recommend />} />
        <Route path="/checklist" element={<Checklist />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Landing />} />
      </Routes>
    </Shell>
  );
}
