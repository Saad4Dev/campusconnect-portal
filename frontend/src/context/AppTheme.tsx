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
            main: mode === "dark" ? "#B8ACFF" : "#5145CD",
            contrastText: mode === "dark" ? "#191333" : "#ffffff",
          },
          secondary: {
            main: mode === "dark" ? "#B8ACFF" : "#5145CD",
            contrastText: mode === "dark" ? "#191333" : "#ffffff",
          },
          background: {
            default: mode === "dark" ? "#111022" : "#F6F7FC",
            paper: mode === "dark" ? "#1C1A32" : "#ffffff",
          },
          text: {
            primary: mode === "dark" ? "#F0EEFF" : "#202139",
            secondary: mode === "dark" ? "#B8B3CD" : "#66667E",
          },
        },
        typography: {
          fontFamily: '"Satoshi", system-ui, sans-serif',
          h3: { fontWeight: 650 },
          h4: { fontWeight: 650 },
          h5: { fontWeight: 650 },
          h6: { fontWeight: 650 },
        },
        shape: { borderRadius: 14 },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: "none",
                fontWeight: 600,
                padding: "11px 18px",
                borderRadius: 11,
                boxShadow: "none",
              },
              outlined: {
                borderColor: mode === "dark" ? "#534D70" : "#C9C6DF",
                color: mode === "dark" ? "#E8E4FF" : "#5145CD",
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
                background: mode === "dark" ? "#17152A" : "#FAFAFE",
                "& fieldset": {
                  borderColor: mode === "dark" ? "#534D70" : "#C9C6DF",
                },
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              root: {
                borderBottom: "1px solid #DCD9ED",
                color: mode === "dark" ? "#E1DDF4" : "#35334F",
              },
              head: {
                background: mode === "dark" ? "#17152A" : "#FAFAFE",
                color: mode === "dark" ? "#C8C2DF" : "#605A7A",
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
