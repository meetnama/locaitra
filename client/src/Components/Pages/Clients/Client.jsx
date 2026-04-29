import {
  Alert,
  Avatar,
  Box,
  Chip,
  Container,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Stack,
  styled,
  Typography,
} from "@mui/material";
import React, { useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import moment from "moment";
import ProjectsTable from "../Projects/ProjectsTable";
import PaymentsTable from "../Payments/PaymentsTable";
import AssignmentsTable from "../Assignments/AssignmentsTable";
import UsersTable from "../Users/UsersTable";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import FileDownloadIcon from "@mui/icons-material/FileDownload";

export default function Client() {
  const params = useParams();

  const [view, setView] = useState("assignments");

  const {
    data: client,
    isLoading: isClientLoading,
    isSuccess: isClientSuccess,
  } = useQuery(["client", params.clientID], async () => {
    return await axios
      .get("/api/companies/client", {
        params: {
          companyId: params.clientID,
        },
      })
      .then((res) => res.data);
  });

  const { data: projects, isLoading: areProjectsLoading } = useQuery(
    ["clientProjects", params.clientID],
    async () => {
      return await axios
        .get("/api/projects", {
          params: {
            company: params.clientID,
          },
        })
        .then((res) => res.data);
    }
  );

  const { data: requests } = useQuery(
    ["clientsAssignments", params.clientID],
    async () => {
      const response = await axios.get("/api/tasks/requests", {
        params: { company: params.clientID },
      });
      return response.data;
    }
  );

  const { data: invoices } = useQuery(
    ["clientPayments", params.clientID],
    async () =>
      await axios
        .get("/api/invoices", {
          params: {
            company: params.clientID,
          },
        })
        .then((res) => res.data),
    {
      enabled: !!params.clientID,
    }
  );

  const {
    data: users,
    isLoading: areUsersLoading,
    isError: areUsersError,
  } = useQuery(
    ["users"],
    async () =>
      await axios
        .get("/api/profiles", {
          params: {
            company: params.clientID,
          },
        })
        .then((res) => {
          if (res.status === 200) {
            return res.data.map((user) => {
              return {
                id: user._id,
                name: `${user.name.first} ${user.name.last}`,
                email: user.email,
                companyName: user.company.name,
                companyId: user.company._id,
                joinDate: moment(user.user.joinDate).format("MMMM Do YYYY"),
                blocked: user.blocked,
              };
            });
          } else return [];
        }),
    { enabled: !!params.clientID }
  );

  const ScrollableStack = styled(Stack)(({ theme }) => ({
    display: "flex",
    flexDirection: "row",
    overflowX: "auto", // Enable horizontal scrolling
    WebkitOverflowScrolling: "touch", // Improve scrolling on iOS
    paddingBottom: theme.spacing(1), // Add some padding for the scrollbar
    "&::-webkit-scrollbar": {
      // Hide scrollbar for Chrome, Safari and Opera
      display: "none",
    },
    msOverflowStyle: "none", // IE and Edge
    scrollbarWidth: "none", // Firefox
  }));

  if (isClientLoading) {
    <Typography>Loading client data...</Typography>;
  }

  if (!isClientSuccess) {
    <Typography>Error retrieving client data!</Typography>;
  }

  if (isClientSuccess) {
    return (
      <Box>
        <Box
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h4" fontWeight="bold" sx={{ mb: 3 }}>
            {client.name || "Company Profile Incomplete"}
          </Typography>
        </Box>

        {client?.contactSalesForCustomPlan?.upgradeRequested && (
          <Box sx={{ mb: 2 }}>
            <Alert color="warning">
              {`Upgrade requested by ${
                client?.contactSalesForCustomPlan?.requester
              } on ${moment(
                client?.contactSalesForCustomPlan?.createdAt
              ).format("MMMM Do YYYY, h:mm a")}`}
            </Alert>
          </Box>
        )}

        <Box sx={{ display: { sm: "flex" } }}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              width: "100%",
            }}
          >
            <Box>
              <b>Email:</b> {client.email}
            </Box>
            <Box>
              <b>Website:</b> {client.website}
            </Box>
            <Box>
              <b>Phone:</b> {client.phone}
            </Box>
            <Box>
              <b>Address:</b>{" "}
              {`${client.address}, ${client?.apt || ""}, ${client.city}, ${
                client.postalCode
              }`}
            </Box>
            <Box>
              <b>Country:</b>{" "}
              {`${client.country?.label || ""} ${client.state?.name || ""}`}
            </Box>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mt: { xs: 2, sm: 0 },
              ml: { xs: 0, sm: 1 },
              width: "100%",
            }}
          >
            <Typography variant="h5" fontWeight="bold">
              Owner
            </Typography>
            <Box>
              <b>Name: </b>
              {`${client.members[0].profileID.name.first} ${client.members[0].profileID.name.last}`}
            </Box>
            <Box>
              <b>Email: </b>
              {client.members[0].profileID.email}
            </Box>
            <Box>
              <b>Join date: </b>
              {moment(client.members[0].profileID.user.joinDate).format(
                "MMMM Do YYYY, h:mm a"
              )}
            </Box>
            <Box>
              <b>Location: </b>
              {`${client.members[0].profileID.user?.country?.city}, ${client.members[0].profileID.user?.country?.country_name}`}
            </Box>
            <Box>
              <b>Last seen: </b>
              {client.members[0].profileID.lastSeen
                ? moment(client.members[0].profileID.lastSeen).format(
                    "MMMM Do YYYY, h:mm a"
                  )
                : "N/A"}
            </Box>
          </Paper>
        </Box>

        <Divider sx={{ my: 3 }} />

        <ScrollableStack direction="row" spacing={1} sx={{ mb: 3 }}>
          <Chip
            label="Assignments"
            variant={view === "assignments" ? "contained" : "outlined"}
            onClick={() => {
              setView("assignments");
            }}
          />
          <Chip
            label="Projects"
            variant={view === "projects" ? "contained" : "outlined"}
            onClick={() => {
              setView("projects");
            }}
          />
          <Chip
            label="Payments"
            variant={view === "payments" ? "contained" : "outlined"}
            onClick={() => {
              setView("payments");
            }}
          />
          <Chip
            label="Members"
            variant={view === "members" ? "contained" : "outlined"}
            onClick={() => {
              setView("members");
            }}
          />
          <Chip
            label="Translation Memories"
            variant={view === "translationMemories" ? "contained" : "outlined"}
            onClick={() => {
              setView("translationMemories");
            }}
          />
          <Chip
            label="Glossaries"
            variant={view === "glossaries" ? "contained" : "outlined"}
            onClick={() => {
              setView("glossaries");
            }}
          />
        </ScrollableStack>

        {view === "assignments" && (
          <>
            <AssignmentsTable isAdmin={true} requests={requests} />
          </>
        )}

        {view === "projects" && (
          <>
            <ProjectsTable isLoading={areProjectsLoading} projects={projects} />
          </>
        )}

        {view === "payments" && (
          <>
            <PaymentsTable invoices={invoices} />
          </>
        )}

        {view === "members" && (
          <>
            <UsersTable users={users} areUsersLoading={areUsersLoading} />
          </>
        )}

        {view === "translationMemories" &&
          client.translationMemories.length > 0 && (
            <Container maxWidth="xs">
              <List>
                {client.translationMemories?.map((item, index) => {
                  return (
                    <ListItem key={index}>
                      <ListItemAvatar>
                        <Avatar>
                          <InsertDriveFileIcon />
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText sx={{ width: "100%" }}>
                        {item?.file?.name}
                      </ListItemText>
                      <IconButton href={item?.file?.link} download>
                        <FileDownloadIcon />
                      </IconButton>
                    </ListItem>
                  );
                })}
              </List>
            </Container>
          )}
        {view === "glossaries" && client.glossaries.length > 0 && (
          <Container maxWidth="xs">
            <List>
              {client.glossaries?.map((item, index) => {
                return (
                  <ListItem key={index}>
                    <ListItemAvatar>
                      <Avatar>
                        <InsertDriveFileIcon />
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText>{item?.file?.name}</ListItemText>
                    <IconButton href={item?.file?.link} download>
                      <FileDownloadIcon />
                    </IconButton>
                  </ListItem>
                );
              })}
            </List>
          </Container>
        )}
      </Box>
    );
  }
}
