import React, { useState, useEffect } from "react";
import {
  AppBar,
  Box,
  Divider,
  Drawer,
  IconButton,
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuList,
  MenuItem,
  Popover,
  Toolbar,
  Tooltip,
  Typography,
  Avatar,
  Button,
  Badge,
  Snackbar,
  Alert,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import AccountCircle from "@mui/icons-material/AccountCircle";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import BrightnessHighIcon from "@mui/icons-material/BrightnessHigh";
import LogoutIcon from "@mui/icons-material/Logout";
import PaymentsIcon from "@mui/icons-material/Payments";
import GroupIcon from "@mui/icons-material/Group";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import BusinessIcon from "@mui/icons-material/Business";
import MenuIcon from "@mui/icons-material/Menu";
import AssignmentIcon from "@mui/icons-material/Assignment";
import axios from "axios";
import { useTheme } from "@mui/material/styles";
import { useLocation, useNavigate, Link } from "react-router-dom";
import NavBreadcrumbs from "./NavBreadcrumbs";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  useProfile,
  useCompany,
  useMember,
  useUser,
} from "../../Logic/queries";
import ContactSupportIcon from "@mui/icons-material/ContactSupport";
import { Navigate } from "react-router-dom";
import useScreenWidth from "../../utils/useScreenWidth";
import ErrorIcon from "@mui/icons-material/Error";
import Notifications from "./Notifications";
import WordsAI from "./WordsAI";
import WorkIcon from "@mui/icons-material/Work";
import BadgeIcon from "@mui/icons-material/Badge";
import WelcomeGift from "./WelcomeGift";

const drawerWidth = 240;

export default function Navigation(props) {
  const { window } = props;
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const screenWidth = useScreenWidth();
  const storedMode = localStorage.getItem("locaitra-theme");

  const { data: user, isLoading: userIsLoading } = useUser();
  const { data: profile } = useProfile();
  const { data: company } = useCompany();
  const { data: member } = useMember();

  const { data: snackbar } = useQuery(
    ["snackbar"],
    () => {
      return queryClient.getQueryData(["snackbar"]);
    },
    {
      initialData: { open: false, msg: "" },
    }
  );

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [darkMode, setDarkMode] = useState(props.darkMode);
  const [currentLocation, setCurrentLocation] = useState("");
  const [themePreference, setThemePreference] = useState("system");
  const [activeAssignments, setActiveAssignments] = useState(0);

  useEffect(() => {
    setThemePreference(storedMode);
  }, [storedMode]);

  const { data: assignmentsStats } = useQuery(
    ["assignments_stats"],
    async () => {
      const response = await axios.get("/api/assignments/stats");
      return response.data;
    },
    {
      enabled: !!profile?._id,
    }
  );

  useEffect(() => {
    let active =
      assignmentsStats?.created +
        assignmentsStats?.accepted +
        assignmentsStats?.revision || 0;
    setActiveAssignments(active);
  }, [assignmentsStats]);

  useEffect(() => {
    setCurrentLocation(location.pathname.split("/")[1]);
  }, [location.pathname]);

  const isMother_Company = company?._id === import.meta.env.VITE_LOCHERE_ID;

  useEffect(() => {}, [darkMode]);

  const handleSignOut = async () => {
    let signingOut = await axios.put("/api/users/logout");

    if (signingOut.status === 200) {
      setAnchorEl(null);

      queryClient.clear();
      queryClient.setQueryData(["user"], { isAuthenticated: false });

      navigate("/");
    }
  };

  const isPathActive = (itemLink) => {
    if (itemLink === "/projects" && currentLocation === "project") {
      return true;
    }
    if (itemLink === "/assignments" && currentLocation === "assignment") {
      return true;
    }
    if (itemLink === "/payments" && currentLocation === "invoice") {
      return true;
    }
  };

  const sidebarItems = [
    {
      text: "Projects",
      link: "/projects",
      icon: <RocketLaunchIcon />,
      disabled: false,
      canView:
        member?.permission?.Projects?.canView === "Everything" ||
        member?.permission?.Projects?.canView === "Owned" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: "Payments",
      link: "/payments",
      icon: <PaymentsIcon />,
      disabled: false,
      canView:
        member?.permission?.Payments?.canView === "Everything" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: "Members",
      link: "/members",
      icon: <GroupIcon />,
      disabled: false,
      canView:
        member?.permission?.Members?.canView === "Everything" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: company?.name,
      link: "/company",
      icon: <BusinessIcon />,
      disabled: false,
      canView:
        company?.owner?.profile === profile?._id || member?.permission?.isAdmin,
    },
  ];

  const adminItems = [
    {
      text: "Assignments",
      link: "/assignments",
      icon: <AssignmentIcon />,
      disabled: false,
      canView:
        member?.permission?.Assignments?.canView === "Everything" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: "Clients",
      link: "/clients",
      icon: <WorkIcon />,
      disabled: false,
      canView:
        company?.owner?.profile === profile?._id || member?.permission?.isAdmin,
    },
    {
      text: "Users",
      link: "/users",
      icon: <BadgeIcon />,
      disabled: false,
      canView:
        company?.owner?.profile === profile?._id || member?.permission?.isAdmin,
    },
    {
      text: "Payments",
      link: "/payments",
      icon: <PaymentsIcon />,
      disabled: false,
      canView:
        member?.permission?.Payments?.canView === "Everything" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: "Members",
      link: "/members",
      icon: <GroupIcon />,
      disabled: false,
      canView:
        member?.permission?.Members?.canView === "Everything" ||
        company?.owner?.profile === profile?._id,
    },
    {
      text: "LOCAITRA",
      link: "/company",
      icon: <BusinessIcon />,
      disabled: false,
      canView:
        company?.owner?.profile === profile?._id || member?.permission?.isAdmin,
    },
  ];

  const drawer = (
    <Box>
      <Box
        sx={{
          pt: 1.2,
          pb: 1.2,
          px: "auto",
          display: "flex",
          justifyContent: "center",
        }}
      >
        <img
          src="https://storage.googleapis.com/lochere_bucket/locaitra%20logo%20gradiant_2.png"
          width={120}
          alt="Locaitra logo"
        />
      </Box>
      <Divider />
      <List
        sx={{
          // selected and (selected + hover) states
          "&& .Mui-selected, && .Mui-selected:hover": {
            bgcolor: props.darkMode
              ? `var(--tree-view-bg-color, ${theme.palette.action.selected})`
              : "#8c8a88",
            borderRadius: 1.4,
            m: "auto",
            color: "var(--tree-view-color)",
          },
          // hover states
          "& .MuiListItemButton-root:hover": {
            borderRadius: 1.4,
            m: "auto",
            bgcolor: props.darkMode
              ? `var(--tree-view-bg-color, ${theme.palette.action.selected})`
              : "#8c8a88",
          },
        }}
        style={{ padding: "8px" }}
      >
        {isMother_Company
          ? adminItems.map((item, index) => {
              if (item.canView) {
                return (
                  <Link
                    to={item.link}
                    style={{ color: "inherit", textDecoration: "none" }}
                    key={index}
                    onClick={() => setMobileOpen(false)}
                  >
                    <ListItem disablePadding>
                      <ListItemButton
                        selected={
                          item.link === location.pathname ||
                          isPathActive(item.link)
                        }
                        disabled={item.disabled}
                        style={{ width: "10px" }}
                      >
                        <ListItemIcon
                          style={{
                            marginLeft: "8px",
                            minWidth: "40px",
                            color: "lightgrey",
                          }}
                        >
                          <Badge
                            color="error"
                            invisible={
                              item.text !== "Assignments" &&
                              assignmentsStats?.created !== 0
                            }
                            badgeContent={assignmentsStats?.created}
                          >
                            {item.icon}
                          </Badge>
                        </ListItemIcon>
                        <ListItemText
                          primary={
                            <Box
                              sx={{
                                display: "flex",
                                justifyContent: "space-between",
                              }}
                            >
                              {item.text === "LOCAITRA" ? (
                                <Box>
                                  LOC
                                  <span style={{ color: "#60b6b2" }}>AI</span>
                                  TRA
                                </Box>
                              ) : (
                                <Box>{item.text}</Box>
                              )}
                              <Box>
                                {item.text === "Assignments" &&
                                  activeAssignments}
                              </Box>
                            </Box>
                          }
                        />
                      </ListItemButton>
                    </ListItem>
                  </Link>
                );
              } else return null;
            })
          : sidebarItems.map((item, index) => {
              if (item.canView) {
                return (
                  <Link
                    to={item.link}
                    style={{ color: "inherit", textDecoration: "none" }}
                    key={index}
                    onClick={() => setMobileOpen(false)}
                  >
                    <ListItem disablePadding>
                      <ListItemButton
                        selected={
                          item.link === location.pathname ||
                          isPathActive(item.link)
                        }
                        disabled={item.disabled}
                        style={{ width: "10px" }}
                      >
                        {item.text === "Projects" ? (
                          <img
                            alt="bird icon"
                            style={{
                              width: "30px",
                              marginRight: "11px",
                              marginLeft: "8px",
                            }}
                            src="https://storage.googleapis.com/lochere_bucket/locaitra_bird_white.png"
                          />
                        ) : (
                          <ListItemIcon
                            style={{
                              marginLeft: "8px",
                              minWidth: "40px",
                              color: "lightgrey",
                            }}
                          >
                            {item.icon}
                          </ListItemIcon>
                        )}
                        <ListItemText primary={item.text} />
                      </ListItemButton>
                    </ListItem>
                  </Link>
                );
              } else return null;
            })}
      </List>
      <Box
        sx={{
          position: "absolute",
          bottom: 0,
          width: "100%",
          p: 2,
        }}
      >
        <Typography
          variant="subtitle1"
          align="center"
          color="darkGrey"
          sx={{ fontSize: 14 }}
        >
          Powered by{" "}
          <Link
            target="_blank"
            rel="noopener"
            style={{
              color: "inherit",
              fontWeight: "bold",
              cursor: "pointer",
              fontSize: 16,
            }}
            to="https://www.google.com/"
          >
            Mother_Company
          </Link>
        </Typography>
      </Box>
    </Box>
  );

  const container =
    window !== undefined ? () => window().document.body : undefined;
  const excludedPaths = new Set([
    "/",
    "/signup",
    "/forgot_password",
    "/reset_password",
    "/verify",
  ]);

  const authPaths = new Set([
    "/signup",
    "/forgot_password",
    "/reset_password",
    "/verify",
    "/",
  ]);

  if (member?.active === false) {
    return (
      <Container>
        <Box sx={{ textAlign: "center", mt: 10 }}>
          <ErrorIcon sx={{ fontSize: 50 }} color="secondary" />
          <Typography variant="h5">Contact your company for details</Typography>
          <Button
            sx={{ mt: 3 }}
            onClick={() => handleSignOut()}
            variant="outlined"
          >
            Log out
          </Button>
        </Box>
      </Container>
    );
  }

  if (
    !excludedPaths.has(location.pathname) &&
    !userIsLoading &&
    !user?.isAuthenticated
  ) {
    return (
      <Navigate
        to={{
          pathname: "/",
          hash: `#redirect${location.pathname}`,
        }}
      />
    );
  }

  // if (location.pathname === "/") {
  //   return (
  //     <Box sx={{ backgroundColor: "transparent" }}>
  //       {props.children}
  //       {screenWidth < 600 && (
  //         <Box
  //           sx={{
  //             position: "absolute",
  //             bottom: 0,
  //             left: 0,
  //             right: 0,
  //             p: 2,
  //           }}
  //         >
  //           <div style={{ textAlign: "center" }}>
  //             <Typography variant="subtitle1" color="text.secondary">
  //               Powered by{" "}
  //               <Link
  //                 target="_blank"
  //                 rel="noopener"
  //                 style={{
  //                   color: "#47aca8",
  //                   fontWeight: "bold",
  //                   cursor: "pointer",
  //                 }}
  //                 href="https://www.google.com/"
  //               >
  //                 {" "}
  //                 Mother_Company
  //               </Link>
  //             </Typography>
  //           </div>
  //         </Box>
  //       )}
  //     </Box>
  //   );
  // }

  if (authPaths.has(location.pathname)) {
    return (
      <Box>
        <AppBar
          sx={{
            backgroundColor: "transparent",
          }}
          component="nav"
          position="fixed"
          elevation={0}
        >
          <Toolbar
            sx={{
              backgroundColor: "transparent",
            }}
          >
            {location.pathname !== "/" && (
              <Box sx={{ pt: 1 }}>
                <Link to="/">
                  <img
                    src={
                      darkMode
                        ? "https://storage.googleapis.com/lochere_bucket/locaitra_logo_3.png"
                        : "https://storage.googleapis.com/locaitra_bucket/UI/locaitra_logo_white2.png"
                    }
                    width={120}
                    alt="Locaitra logo"
                  />
                </Link>
              </Box>
            )}

            <Box sx={{ ml: "auto" }}>
              <Tooltip title="Contact Support">
                <IconButton
                  sx={{ ml: 2 }}
                  component="a"
                  href={`mailto:support@locaitra.com?subject=Support Request`}
                  target="_blank"
                >
                  <ContactSupportIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Dark Mode">
                <IconButton
                  onClick={() => {
                    setDarkMode(!darkMode);
                    props.toggleTheme();
                  }}
                >
                  {props.darkMode ? (
                    <BrightnessHighIcon fontSize="small" />
                  ) : (
                    <Brightness4Icon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
            </Box>
          </Toolbar>
        </AppBar>

        <Box
          sx={{
            pt: location.pathname === "/" ? 0 : 20,
            height: "100vh",
            background: darkMode
              ? "radial-gradient(ellipse farthest-corner at top center, #52c0b4 0%, #317d82 25%, #0c2e39 65%, #051a21 80%, #000000 100%);"
              : "linear-gradient(to right, #5fb9b4, #9ef4f6 50%, #f8fffe)",
          }}
        >
          {location.pathname !== "/" && <Toolbar />}

          <Box>{props.children}</Box>
        </Box>

        <Box
          sx={{
            position: "absolute",
            bottom: 0,
            left: 10,
            p: 2,
            color: "white",
          }}
        >
          <div style={{ textAlign: "center", color: "white" }}>
            <Typography
              variant="subtitle1"
              sx={{ color: "white", fontSize: 14 }}
            >
              Powered by{" "}
              <Link
                target="_blank"
                rel="noopener"
                style={{
                  color: "white",
                  fontWeight: "bold",
                  cursor: "pointer",
                  fontSize: 16,
                  textDecoration: "none",
                }}
                href="https://www.google.com/"
              >
                Mother_Company
              </Link>
            </Typography>
          </div>
        </Box>
      </Box>
    );
  }

  if (profile?.blocked?.status === true) {
    return (
      <Container sx={{ mt: 10 }} maxWidth="sm">
        <Typography>
          It seems that your access has been temporarily blocked. If you believe
          this is a mistake or need assistance, please contact us at{" "}
          <Link style={{ color: "inherit" }} to="mailto:support@locaitra.com">
            support@locaitra.com
          </Link>
          . We’re here to help and will work to resolve this as quickly as
          possible.
        </Typography>
        <Typography>Thank you for your understanding!</Typography>
      </Container>
    );
  }

  if (user?.isAuthenticated && company?.stepperCompleted) {
    return (
      <Box sx={{ display: "flex" }}>
        <AppBar
          component="nav"
          position="fixed"
          sx={{
            width: { md: `calc(100% - ${drawerWidth}px)` },
            ml: { md: `${drawerWidth}px` },
            background:
              isMother_Company &&
              `
         black
          `,
            backdropFilter: "blur(10px)",
          }}
          elevation={0}
        >
          <Toolbar>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={() => setMobileOpen(true)}
              sx={{ mr: 2, display: { md: "none" }, color: "white" }}
            >
              <MenuIcon />
            </IconButton>

            <Box style={{ marginRight: "auto" }}>
              <NavBreadcrumbs />
            </Box>

            {process.env.NODE_ENV === "development" && (
              <Box sx={{ color: "white" }}>
                {screenWidth} ({screenWidth - 240})
              </Box>
            )}

            <Box
              style={{
                marginLeft: "auto",
                display: "flex",
                alignItems: "center",
              }}
            >
              {!isMother_Company && <WordsAI />}

              <Notifications />

              {/* <Tooltip title="Contact Support">
                <IconButton
                  sx={{ color: "white" }}
                  component="a"
                  href={`mailto:support@locaitra.com?subject=Support Request`}
                  target="_blank"
                >
                  <ContactSupportIcon />
                </IconButton>
              </Tooltip> */}

              <Tooltip title="account">
                <IconButton
                  sx={{ color: "white" }}
                  onClick={(e) => setAnchorEl(e.currentTarget)}
                >
                  <Avatar
                    src={profile?.photo}
                    sx={{
                      width: 30,
                      height: 30,
                      fontSize: 14,
                      fontWeight: "bold",
                    }}
                  />
                </IconButton>
              </Tooltip>

              <Popover
                id={Boolean(anchorEl) ? "settings menu" : undefined}
                open={Boolean(anchorEl)}
                anchorEl={anchorEl}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{
                  vertical: "bottom",
                  horizontal: "left",
                }}
              >
                <Box sx={{ display: "flex", m: "16px", alignItems: "center" }}>
                  <Avatar
                    src={profile?.photo}
                    sx={{ width: 45, height: 45, mr: 2 }}
                  />
                  <Box>
                    <Typography>{`${profile?.name.first} ${profile?.name.last}`}</Typography>
                    <Typography color="text.secondary">
                      {profile?.email}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ p: 1 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Theme</InputLabel>
                    <Select
                      value={themePreference}
                      label="Theme"
                      onChange={(e) => {
                        setThemePreference(e.target.value);
                        props.setTheme(e.target.value);
                      }}
                    >
                      <MenuItem value="light">Light</MenuItem>
                      <MenuItem value="dark">Dark</MenuItem>
                      <MenuItem value="system">System</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
                <Divider />
                <MenuList>
                  <Link
                    to="/account"
                    style={{ textDecoration: "none", color: "inherit" }}
                    onClick={() => setAnchorEl(null)}
                  >
                    <MenuItem>
                      <ListItemIcon>
                        <AccountCircle fontSize="small" />
                      </ListItemIcon>
                      <ListItemText>Profile Settings</ListItemText>
                    </MenuItem>
                  </Link>

                  <MenuItem
                    component="a"
                    href={`mailto:support@locaitra.com?subject=Support Request`}
                    target="_blank"
                  >
                    <ListItemIcon>
                      <ContactSupportIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Contact Support</ListItemText>
                  </MenuItem>

                  <MenuItem onClick={handleSignOut}>
                    <ListItemIcon>
                      <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Log out</ListItemText>
                  </MenuItem>
                </MenuList>
              </Popover>
            </Box>
          </Toolbar>
        </AppBar>
        <Box
          component="nav"
          sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
          aria-label="mailbox folders"
        >
          <Drawer
            container={container}
            variant="temporary"
            open={mobileOpen}
            onClick={() => setMobileOpen(false)}
            ModalProps={{
              keepMounted: true, // Better open performance on mobile.
            }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": {
                boxSizing: "border-box",
                width: drawerWidth,
                backgroundColor: props.darkMode
                  ? "rgb(48, 45, 43, 0.7)"
                  : "rgb(102, 95, 89, 0.7)",
                color: "white",
                backdropFilter: "blur(10px)",
              },
            }}
          >
            {drawer}
          </Drawer>
          <Drawer
            variant="permanent"
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": {
                boxSizing: "border-box",
                width: drawerWidth,
                color: "white",
              },
            }}
            open
          >
            {drawer}
          </Drawer>
        </Box>

        <Container
          component="main"
          sx={{
            mb: "48px",
            px: { xs: 3, sm: 3 },
            width: { md: `calc(100% - ${drawerWidth}px)` },
            position: "relative",
          }}
        >
          <Toolbar />
          <Box sx={{ mt: 3 }}>{props.children}</Box>
        </Container>

        <Snackbar
          open={snackbar?.open}
          anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
          autoHideDuration={snackbar?.duration || 3000}
          onClose={() =>
            queryClient.setQueryData(["snackbar"], { open: false })
          }
        >
          <Alert
            severity={snackbar?.severity}
            variant="filled"
            onClose={() =>
              queryClient.setQueryData(["snackbar"], { open: false })
            }
          >
            {snackbar?.msg}
          </Alert>
        </Snackbar>

        <WelcomeGift company={company} />
      </Box>
    );
  } else if (user?.isAuthenticated && !company?.stepperCompleted) {
    return (
      <Container sx={{ display: "flex" }}>
        <AppBar position="fixed" elevation={0}>
          <Toolbar
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <img
              src={
                darkMode
                  ? "https://storage.googleapis.com/lochere_bucket/locaitra_logo_dark.png"
                  : "https://storage.googleapis.com/lochere_bucket/locaitra.png"
              }
              alt="Locaitra Logo"
              height={"30px"}
            />
            <Box>
              <Tooltip title="Account">
                <IconButton
                  size="large"
                  aria-label="account settings"
                  aria-controls={Boolean(anchorEl) ? "menu-appbar" : undefined}
                  aria-describedby={
                    Boolean(anchorEl) ? "settings menu" : undefined
                  }
                  onClick={(e) => setAnchorEl(e.currentTarget)}
                  sx={{ color: "white" }}
                >
                  <AccountCircle />
                </IconButton>
              </Tooltip>
              <Popover
                id={Boolean(anchorEl) ? "settings menu" : undefined}
                open={Boolean(anchorEl)}
                anchorEl={anchorEl}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{
                  vertical: "bottom",
                  horizontal: "left",
                }}
              >
                <Box sx={{ display: "flex", m: "16px", alignItems: "center" }}>
                  <Avatar
                    src={props.profile?.user?.picture}
                    style={{ marginRight: "20px" }}
                  />
                  <Box>
                    <Typography>{`${profile?.name.first} ${profile?.name.last}`}</Typography>
                    <Typography color="text.secondary">
                      {profile?.email}
                    </Typography>
                  </Box>
                </Box>
                <Divider />
                <MenuList>
                  <MenuItem
                    onClick={() => {
                      setDarkMode(!darkMode);
                      props.toggleTheme();
                    }}
                  >
                    <ListItemIcon>
                      {props.darkMode ? (
                        <BrightnessHighIcon fontSize="small" />
                      ) : (
                        <Brightness4Icon fontSize="small" />
                      )}
                    </ListItemIcon>
                    <ListItemText>
                      {props.darkMode ? "Light Mode" : "Dark Mode"}
                    </ListItemText>
                  </MenuItem>
                  <Divider />

                  <MenuItem onClick={handleSignOut}>
                    <ListItemIcon>
                      <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Log out</ListItemText>
                  </MenuItem>
                </MenuList>
              </Popover>
            </Box>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: 0,
            width: { sm: `calc(100% - ${drawerWidth}px)` },
          }}
          style={{ padding: 0 }}
        >
          <div>{props.children}</div>
        </Box>
      </Container>
    );
  } else return props.children;
}
