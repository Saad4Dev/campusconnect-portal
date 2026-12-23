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
import { MotionConfig } from "framer-motion";
import { AppearanceProvider } from "./context/AppearanceContext";
// AppShell owns scroll resets, including its scrollable content ancestors.
// Native Back/Forward restoration must not overwrite them after route commit.
if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppearanceProvider>
      <AppTheme>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <AuthProvider>
              <AppErrorBoundary>
                <App />
              </AppErrorBoundary>
            </AuthProvider>
          </BrowserRouter>
        </MotionConfig>
      </AppTheme>
    </AppearanceProvider>
  </StrictMode>,
);
