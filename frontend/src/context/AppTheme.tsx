import { useMemo, type ReactNode } from "react";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { useAppearance } from "./AppearanceContext";
export function AppTheme({ children }: { children: ReactNode }) {
  const { mode } = useAppearance();
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === "dark" ? "#63d6b4" : "#176449",
            contrastText: mode === "dark" ? "#0b1818" : "#ffffff",
          },
          secondary: {
            main: mode === "dark" ? "#63d6b4" : "#176449",
            contrastText: mode === "dark" ? "#0b1818" : "#ffffff",
          },
          background: {
            default: mode === "dark" ? "#10171e" : "#f1f5f2",
            paper: mode === "dark" ? "#182129" : "#ffffff",
          },
          text: {
            primary: mode === "dark" ? "#edf2f5" : "#213c31",
            secondary: mode === "dark" ? "#a5b8c4" : "#52695e",
          },
        },
        typography: {
          fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
          h3: { fontWeight: 650 },
          h4: { fontWeight: 650 },
          h5: { fontWeight: 650 },
          h6: { fontWeight: 650 },
        },
        shape: { borderRadius: 10 },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: "none",
                fontWeight: 600,
                padding: "10px 18px",
                boxShadow: "none",
              },
              outlined: {
                borderColor: mode === "dark" ? "#536876" : "#95aea0",
                color: mode === "dark" ? "#d8e3eb" : "#25543c",
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: { backgroundImage: "none", boxShadow: "none" },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              root: {
                background: mode === "dark" ? "#111b23" : "#f8fbf9",
                "& fieldset": {
                  borderColor: mode === "dark" ? "#536876" : "#95aea0",
                },
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              root: {
                borderBottom: "1px solid #2a3640",
                color: mode === "dark" ? "#c8d3dd" : "#254936",
              },
              head: {
                background: mode === "dark" ? "#111b23" : "#f8fbf9",
                color: mode === "dark" ? "#a6b8c5" : "#3e604d",
                fontSize: 11,
                letterSpacing: ".07em",
                textTransform: "uppercase",
              },
            },
          },
          MuiTab: { styleOverrides: { root: { textTransform: "none" } } },
          MuiChip: {
            styleOverrides: { root: { borderRadius: 6, fontSize: 11 } },
          },
        },
      }),
    [mode],
  );
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
