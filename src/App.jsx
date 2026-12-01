import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import LegalLayout, { NotFound } from "./components/LegalLayout";
import PrivacyPolicy from "./components/PrivacyPolicy";
import Terms from "./components/Terms";
import TapShot from "./components/TapShot";
import TapShotSupport from "./components/TapShotSupport";
import TapShotPrivacy from "./components/TapShotPrivacy";

/*
 * The homepage is plain HTML and three.js (index.html, src/home). This React
 * app, served from app.html, only carries the older pages: the TapShot
 * microsite and the legal pages for the app store listings.
 */
function App() {
  return (
    <Router>
      <Routes>
        <Route path="/tapshot" element={<TapShot />} />
        <Route path="/support" element={<TapShotSupport />} />
        <Route path="/tap-shot-privacy" element={<TapShotPrivacy />} />
        <Route element={<LegalLayout />}>
          <Route path="/number-energy-converter-privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
