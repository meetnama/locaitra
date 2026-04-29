import React, { useState, useEffect, useMemo, createContext } from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import useMediaQuery from "@mui/material/useMediaQuery";
import Signup from "./Components/Authentication/SignUp";
import SignIn from "./Components/Authentication/SignIn";
import ForgotPassword from "./Components/Authentication/ForgotPassword";
import ResetPassword from "./Components/Authentication/ResetPassword";
import Navigation from "./Components/Section/Navigation";
import Dashboard from "./Components/Pages/Dashboard";
import Account from "./Components/Pages/Account";
import Company from "./Components/Pages/Company/Company";
import Members from "./Components/Pages/Members/Members";
import Projects from "./Components/Pages/Projects/Projects";
import ProjectPage from "./Components/Pages/Projects/ProjectPage";
import Payments from "./Components/Pages/Payments/Payments";
import Payment from "./Components/Pages/Payments/Payment";
import Join from "./Components/Authentication/Join";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Verify from "./Components/Authentication/Verify";
import socket from "./socket";
import Assignments from "./Components/Pages/Assignments/Assignments";
import NotFound from "./Components/NotFound";
import NotAuth from "./Components/NotAuth";
import Clients from "./Components/Pages/Clients/Clients";
import Client from "./Components/Pages/Clients/Client";
import Assignment from "./Components/Pages/Assignments/Assignment";
import Users from "./Components/Pages/Users/Users";
import WelcomePage from "./Components/Pages/Company/WelcomePage";

socket.on("connect", () => {
  console.log("user is connected to socket.io");
});

socket.on("disconnect", () => {
  console.log("user is disconnected to socket.io");
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true, // disable refetch on window focus
    },
  },
});

const Pages = React.memo(() => {
  return (
    <Routes>
      <Route path="/" element={<SignIn />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/account" element={<Account />} />
      <Route path="/company" element={<Company />} />
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/forgot_password" element={<ForgotPassword />} />
      <Route path="/reset_password" element={<ResetPassword />} />
      <Route path="/members" element={<Members />} />
      <Route path="/assignments" element={<Assignments />} />
      <Route path="/assignments/:assignmentID" element={<Assignment />} />
      <Route path="/clients" element={<Clients />} />
      <Route path="/clients/:clientID" element={<Client />} />
      <Route path="/users" element={<Users />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/project/:projectID" element={<ProjectPage />} />
      <Route path="/payments" element={<Payments />} />
      <Route path="/payment/:paymentID" element={<Payment />} />
      <Route path="/join/:token" element={<Join />} />
      <Route path="/not_authorized" element={<NotAuth />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
});

const ColorModeContext = createContext({ toggleColorMode: () => {} });

const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#3daba6",
    },
    secondary: {
      main: "#413c39",
    },
    error: {
      main: "#EF4E4E",
    },
    custome: {
      main: "#f5f5f5",
    },
    textPrimary: {
      main: "#f5f5f5",
    },
    background: {
      default: "#f4f3f2",
      paper: "#fbfbfb",
    },
  },
  mixins: {
    toolbar: {
      minHeight: 47,
    },
  },
  typography: {
    fontFamily: "'Urbanist', 'Roboto' sans-serif",
  },
  components: {
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: "#665f59",
        },
      },
    },
  },
});

const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#3daba6",
    },
    secondary: {
      main: "#dbcec3",
    },
    error: {
      main: "#EF4E4E",
    },
    custome: {
      main: "#212121",
    },
    background: {
      default: "#302d2a",
      paper: "#3d3936",
    },
  },
  mixins: {
    toolbar: {
      minHeight: 47,
    },
  },
  typography: {
    fontFamily: "'Urbanist', 'Roboto' sans-serif",
  },
  components: {
    MuiDialog: {
      styleOverrides: {
        paper: {
          background: "#302d2a",
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: "#302d2a",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: "#302d2a",
        },
      },
    },
    MuiCollapse: {
      styleOverrides: {
        root: {
          background: "#3d3936",
        },
      },
    },
    MuiTable: {
      styleOverrides: {
        root: {
          background: "#3d3936",
        },
      },
    },
  },
});

export default function App() {
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");

  const [mode, setMode] = useState(() => {
    return localStorage.getItem("locaitra-theme") || "system"; // Default to "system"
  });

  useEffect(() => {
    const storedMode = localStorage.getItem("locaitra-theme");

    if (!storedMode || storedMode === "system") {
      setMode(prefersDarkMode ? "dark" : "light");
    } else {
      setMode(storedMode);
    }
  }, [prefersDarkMode]);

  const theme = useMemo(() => {
    return mode === "dark" ? darkTheme : lightTheme;
  }, [mode]);

  const colorMode = useMemo(
    () => ({
      toggleColorMode: () => {
        setMode((prevMode) => {
          let newTheme = prevMode === "light" ? "dark" : "light";
          localStorage.setItem("locaitra-theme", newTheme);
          return newTheme;
        });
      },
      setUserPreference: (newPreference) => {
        if (newPreference === "system") {
          setMode(prefersDarkMode ? "dark" : "light");
        } else {
          setMode(newPreference);
        }
        localStorage.setItem("locaitra-theme", newPreference);
      },
    }),
    [prefersDarkMode] // Add prefersDarkMode to the dependency array
  );

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Router>
          <QueryClientProvider client={queryClient}>
            <div style={{ height: "100%" }}>
              <Navigation
                toggleTheme={colorMode.toggleColorMode}
                setTheme={(v) => colorMode.setUserPreference(v)}
                darkMode={theme.palette.mode === "dark" ? true : false}
              >
                <Pages />
              </Navigation>
            </div>
            <ReactQueryDevtools />
          </QueryClientProvider>
        </Router>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
