import { Route, Routes } from "react-router-dom";
import { Shell } from "./Shell";
import { Checklist } from "./pages/Checklist";
import { Checkout } from "./pages/Checkout";
import { Dashboard } from "./pages/Dashboard";
import { Guide } from "./pages/Guide";
import { Landing } from "./pages/Landing";
import { Setup } from "./pages/Setup";
import { Terms } from "./pages/Terms";

export function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/checklist" element={<Checklist />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Landing />} />
      </Routes>
    </Shell>
  );
}
