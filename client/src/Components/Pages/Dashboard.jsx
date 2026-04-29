import * as React from "react";
import axios from "axios";
import {
  IconButton,
  Typography,
  Box,
  Card,
  Stack,
  CardContent,
  Paper,
  Chip,
  Skeleton,
  Tooltip,
} from "@mui/material";
import Project from "./Projects/Project";
import AddIcon from "@mui/icons-material/Add";
import { Link } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import ProgressBar from "../Kit/ProgressBar";
import RocketIcon from "@mui/icons-material/Rocket";
import { useQueryClient } from "@tanstack/react-query";
import { useCompany, useMember, useProfile } from "../../Logic/queries";
import PaymentsIcon from "@mui/icons-material/Payments";

export default function Dashboard() {
  const queryClient = useQueryClient();
  const companyQuery = queryClient.getQueryData(["company"]);

  const theme = useTheme();
  const { data: profile } = useProfile();
  const { data: company } = useCompany();
  const { data: member } = useMember();

  const [stats, setStats] = React.useState({});
  const [loading, setLoading] = React.useState(true);
  const [permissions, setPermissions] = React.useState({
    projects: {
      canView: false,
      canEdit: false,
    },
    finance: {
      canView: false,
    },
    fetched: false,
  });

  // set user permissions
  React.useEffect(() => {
    let isOwner = company?.owner?.profile === profile?._id;

    let projectsCanViewEverything =
      member?.permission?.Projects?.canView === "Everything";
    let projectsCanViewOwned =
      member?.permission?.Projects?.canView === "Owned";
    let projectsCanView =
      projectsCanViewEverything || projectsCanViewOwned || isOwner;
    let projectsCanEdit = member?.permission?.Projects?.canEdit || isOwner;

    let resourcesCanViewEverything =
      member?.permission?.Resources?.canView === "Everything";
    let resourcesCanViewOwned =
      member?.permission?.Resources?.canView === "Owned";
    let resourcesCanView =
      resourcesCanViewEverything || resourcesCanViewOwned || isOwner;
    let resourcesCanEdit = member?.permission?.Resources?.canEdit || isOwner;

    let financeCanView =
      member?.permission?.Finance?.canView === "Everything" || isOwner;

    setPermissions({
      fetched: true,
      projects: {
        canView: projectsCanView,
        canEdit: projectsCanEdit,
        canViewType: member?.permission?.Projects?.canView,
      },

      resources: {
        canView: resourcesCanView,
        canEdit: resourcesCanEdit,
      },
      finance: {
        canView: financeCanView,
      },
    });
  }, [member, company?.owner, profile?._id]);

  React.useEffect(() => {
    if (permissions.fetched) {
      let getProjectsProps = () => {
        if (
          permissions.projects.canView &&
          permissions.projects.canViewType === "Owned"
        ) {
          return {
            projectManager: {
              $exists: true,
              $eq: profile?._id,
            },
          };
        } else if (!permissions.projects.canView) {
          return {
            status: {
              $exists: true,
              $eq: "false",
            },
          };
        } else return {};
      };

      let getFinanceProps = () => {
        if (permissions.finance.canView) {
          return ["Draft", "Unpaid", "Sent", "Past Due", "Paid", "Sent"];
        } else return ["false"];
      };

      const fetchStatsData = async () => {
        const stats = await axios.get("/api/users/dashboard_data", {
          params: {
            companyId: companyQuery?._id,
            projectsProps: getProjectsProps(),
            financeProps: getFinanceProps(),
          },
        });

        setStats(stats.data);
        setLoading(false);
      };

      fetchStatsData();
    }
  }, [permissions]);

  const gridContainer = {
    display: "grid",
    gap: "24px",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    width: "100%",
    mt: 6,
    // media query for larger screens
    "@media (min-width: 700px)": {
      gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))",
    },
  };

  const gridItem = {
    maxWidth: "100%",
  };

  return (
    <Box>
      {/* <div>{`isOwner: ${member?.status}`}</div> */}
      <Box sx={{ my: 3 }}>
        <Typography variant="h4" fontWeight="bold">
          Dashboard
        </Typography>
      </Box>

      <Box sx={gridContainer}>
        {permissions.projects.canView && (
          <Box sx={{ ...gridItem, width: "100%" }} component="div">
            <React.Fragment>
              <Card variant="outlined" sx={{ height: "282px" }}>
                <CardContent>
                  <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                  >
                    <Link
                      to="/projects"
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      <Typography variant="h5" component="div" sx={{ mr: 1 }}>
                        Projects
                      </Typography>
                    </Link>

                    {permissions.projects.canEdit && (
                      <Box sx={{ mr: "auto" }}>
                        <Project isNew={true}>
                          <Tooltip title="Create Project">
                            <IconButton>
                              <AddIcon />
                            </IconButton>
                          </Tooltip>
                        </Project>
                      </Box>
                    )}

                    {stats?.projects?.count > 3 && (
                      <Tooltip title="Number of active projects">
                        <Paper
                          sx={{
                            p: 2,
                            maxHeight: 3,
                            display: "flex",
                            alignContent: "center",
                            alignItems: "center",
                            cursor: "help",
                          }}
                          variant="outlined"
                        >
                          <Typography fontWeight="bold">
                            {stats?.projects?.count}
                          </Typography>
                        </Paper>
                      </Tooltip>
                    )}
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ my: 2 }}>
                    <Chip
                      label="Recent"
                      size="small"
                      // variant={selectedPage === "profile" ? "contained" : "outlined"}
                      // onClick={() => setSelectedPage("profile")}
                    />
                    {/* <Tooltip title="upcoming feature" sx={{ cursor: "wait" }}>
                      <Chip
                        label="Favorites"
                        variant="outlined"
                        size="small"
                        // variant={selectedPage === "rates" ? "contained" : "outlined"}
                        // onClick={() => setSelectedPage("rates")}
                      />
                    </Tooltip> */}
                  </Stack>

                  {loading && (
                    <Box>
                      <Skeleton animation="wave" height={53} />
                      <Skeleton animation="wave" height={53} />
                      <Skeleton animation="wave" height={53} />
                    </Box>
                  )}

                  {!loading && stats?.projects?.recent?.length > 0 ? (
                    stats?.projects?.recent?.map((project) => {
                      return (
                        <Link
                          key={project._id}
                          to={`/project/${project._id}`}
                          style={{ textDecoration: "none" }}
                        >
                          <Paper
                            key={project._id}
                            sx={{
                              p: 1,
                              mb: 1,
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              ":hover": {
                                bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
                              },
                            }}
                            variant="outlined"
                          >
                            <Typography fontWeight="bold">
                              {project.name}
                            </Typography>
                            <Box sx={{ minWidth: "150px" }}>
                              <ProgressBar statuses={project.tasks} />
                            </Box>
                          </Paper>
                        </Link>
                      );
                    })
                  ) : (
                    <Paper
                      variant="outlined"
                      sx={{
                        height: "150px",
                        p: 3,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <RocketIcon sx={{ fontSize: 50, color: "grey" }} />
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        no projects found
                      </Typography>
                    </Paper>
                  )}
                </CardContent>
              </Card>
            </React.Fragment>
          </Box>
        )}

        {permissions.finance.canView && (
          <Box sx={{ ...gridItem, width: "100%" }} component="div">
            <React.Fragment>
              <Card variant="outlined" sx={{ height: "282px" }}>
                <CardContent>
                  <Box display="flex" justifyContent="space-between">
                    <Link
                      to="/payments"
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      <Typography variant="h5" component="div" sx={{ mr: 1 }}>
                        Finance
                      </Typography>
                    </Link>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ my: 2 }}>
                    <Chip
                      label="Recent"
                      size="small"
                      // variant={selectedPage === "profile" ? "contained" : "outlined"}
                      // onClick={() => setSelectedPage("profile")}
                    />
                  </Stack>
                  {loading && (
                    <Box>
                      <Skeleton animation="wave" height={53} />
                      <Skeleton animation="wave" height={53} />
                      <Skeleton animation="wave" height={53} />
                    </Box>
                  )}

                  {!loading && stats.finance.recent.length > 0 ? (
                    stats.finance?.recent?.map((invoice) => {
                      return (
                        <Link
                          key={invoice._id}
                          to={`/invoice/${invoice._id}`}
                          style={{ textDecoration: "none" }}
                        >
                          <Paper
                            sx={{
                              p: 1,
                              mb: 1,
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              ":hover": {
                                bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
                              },
                            }}
                            variant="outlined"
                          >
                            <Typography fontWeight="bold">
                              {invoice.project.name.length > 20
                                ? `${invoice.project.name.slice(0, 20)}...`
                                : invoice.project.name}
                            </Typography>
                            <Typography>
                              {`${invoice.amount} ${invoice.currency}`}
                            </Typography>
                            <Chip label={invoice.status} size="small" />

                            <Box sx={{ minWidth: "150px" }}>
                              {invoice.invoiceType === "Purchase Order" ? (
                                <Typography>
                                  <i>to</i>
                                  {` ${invoice.resource.name.first} ${invoice.resource.name.last}`}
                                </Typography>
                              ) : (
                                <Typography>
                                  <i>to</i>
                                  {` ${invoice.client.name}`}
                                </Typography>
                              )}
                            </Box>
                          </Paper>
                        </Link>
                      );
                    })
                  ) : (
                    <Paper
                      variant="outlined"
                      sx={{
                        height: "150px",
                        p: 3,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <PaymentsIcon sx={{ fontSize: 50, color: "grey" }} />
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        no invoices found
                      </Typography>
                    </Paper>
                  )}
                </CardContent>
              </Card>
            </React.Fragment>
          </Box>
        )}
      </Box>
    </Box>
  );
}
