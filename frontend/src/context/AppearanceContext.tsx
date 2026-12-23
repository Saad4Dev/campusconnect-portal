import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePersistentState } from "../lib/storage";
type Mode = "light" | "dark";
const AppearanceContext = createContext<{
  mode: Mode;
  setMode: (mode: Mode) => void;
}>({ mode: "dark", setMode: () => {} });
// eslint-disable-next-line react-refresh/only-export-components
export const useAppearance = () => useContext(AppearanceContext);
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [storedMode, setMode] = usePersistentState<Mode>(
    "campusconnect_theme",
    "dark",
  );
  const mode = storedMode === "light" ? "light" : "dark";
  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);
  return (
    <AppearanceContext.Provider value={{ mode, setMode }}>
      {children}
    </AppearanceContext.Provider>
  );
}
