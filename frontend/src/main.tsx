import { BackendAvailabilityProvider } from "./context/BackendAvailability";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppTheme } from "./context/AppTheme";
import App from "./App";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { AuthProvider } from "./context/AuthContext";
import "./fonts.css";
import "./index.css";
import "./layout-refinements.css";
import "./indigo.css";
import "./auth.css";
import { MotionConfig } from "framer-motion";
import { AppearanceProvider } from "./context/AppearanceContext";
// AppShell owns scroll resets, including its scrollable content ancestors.
// Native Back/Forward restoration must not overwrite them after route commit.
if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
// Older provider links may return a session or an error at the site root.
const emailHash = new URLSearchParams(window.location.hash.slice(1));
if ((emailHash.has("access_token") || emailHash.has("error_code") || emailHash.has("error")) && window.location.pathname !== "/auth/callback" && window.location.pathname !== "/account") {
  window.history.replaceState(window.history.state, "", "/auth/callback" + window.location.search + window.location.hash);
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppearanceProvider>
      <AppTheme>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <AuthProvider><BackendAvailabilityProvider>
              <AppErrorBoundary>
                <App />
              </AppErrorBoundary>
            </BackendAvailabilityProvider></AuthProvider>
          </BrowserRouter>
        </MotionConfig>
      </AppTheme>
    </AppearanceProvider>
  </StrictMode>,
);
