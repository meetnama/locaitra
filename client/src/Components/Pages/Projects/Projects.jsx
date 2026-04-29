import * as React from "react";
import Project from "./Project";
import ProjectsTable from "./ProjectsTable";
import {
  Button,
  Stack,
  Chip,
  Box,
  Typography,
  Alert,
  Snackbar,
  styled,
} from "@mui/material";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { useCompany, useMember, useProfile } from "../../../Logic/queries";
import { useNavigate } from "react-router-dom";

export default function Projects(props) {
  const navigate = useNavigate();

  const [filter, setFilter] = React.useState("created");
  const [snackbar, setSnackBar] = React.useState({
    status: false,
    message: "",
  });

  const { data: company } = useCompany();
  const { data: member } = useMember();
  const { data: profile } = useProfile();

  let canEdit =
    member?.permission?.Projects?.canEdit ||
    company?.owner?.profile === profile?._id;

  const fetchProjects = async (query) => {
    if (
      member?.permission?.Projects?.canView === "Everything" ||
      company?.owner?.profile === profile?._id
    ) {
      const { data } = await axios.get("/api/projects/", { params: query });
      return data;
    }
    if (member?.permission?.Projects?.canView === "Owned") {
      const { data } = await axios.get("/api/projects/", {
        params: {
          ...query,
          projectManager: profile?._id,
        },
      });
      return data;
    }
    if (member?.permission?.Projects?.canView === "None") {
      return [];
    }
  };

  const { data: projects, isLoading } = useQuery(
    ["projects", filter, company?._id],
    async () => {
      if (filter === "created") {
        return await fetchProjects({
          company: company?._id,
          archived: { $ne: true },
          "status.name": "Created",
        });
      }

      if (filter === "inProgress") {
        return await fetchProjects({
          company: company?._id,
          archived: { $ne: true },
          "status.name": "In Progress",
        });
      }

      if (filter === "completed") {
        return await fetchProjects({
          company: company?._id,
          archived: { $ne: true },
          "status.name": "Completed",
        });
      }

      if (filter === "deleted") {
        return await fetchProjects({
          company: company?._id,
          archived: true,
        });
      }
    },
    {
      enabled: !!company?._id && !!member?._id,
    }
  );

  const PulsingButton = styled(Button)(({ theme }) => ({
    animation: "pulse 1.5s infinite", // Adjust duration as needed
    "@keyframes pulse": {
      "0%": {
        transform: "scale(1)",
        boxShadow: "0 0 0 0 rgba(0, 123, 255, 0.7)", // Adjust color to match button
      },
      "70%": {
        transform: "scale(1.1)",
        boxShadow: "0 0 0 10px rgba(0, 123, 255, 0)", // Adjust color and spread
      },
      "100%": {
        transform: "scale(1)",
        boxShadow: "0 0 0 0 rgba(0, 123, 255, 0)",
      },
    },
  }));

  if (member?.permission?.Projects?.canView === "None") {
    return navigate("/not_authorized");
  }

  return (
    <div>
      <Box
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h4" fontWeight="bold">
          Projects
        </Typography>

        <Box sx={{ display: "flex" }}>
          {canEdit && (
            <Project
              isNew={true}
              setSnackBar={(snackBarStatus) =>
                setSnackBar({ status: snackBarStatus, type: "added" })
              }
            >
              <PulsingButton
                variant="contained"
                aria-label="add resource button"
                sx={{ color: "white", fontWeight: "bold" }}
              >
                Create
              </PulsingButton>
            </Project>
          )}
        </Box>
      </Box>

      {
        <Stack direction="row" spacing={1} sx={{ my: 3 }}>
          <Chip
            label="Created"
            variant={filter === "created" ? "contained" : "outlined"}
            onClick={() => {
              setFilter("created");
            }}
          />
          <Chip
            label="In Progress"
            variant={filter === "inProgress" ? "contained" : "outlined"}
            onClick={() => {
              setFilter("inProgress");
            }}
          />
          <Chip
            label="Completed"
            variant={filter === "completed" ? "contained" : "outlined"}
            onClick={() => {
              setFilter("completed");
            }}
          />
          <Chip
            label="Deleted"
            variant={filter === "deleted" ? "contained" : "outlined"}
            onClick={() => {
              setFilter("deleted");
            }}
          />
        </Stack>
      }

      <ProjectsTable isLoading={isLoading} projects={projects} />

      <Snackbar
        open={snackbar.status}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        autoHideDuration={3000}
        onClose={() => setSnackBar({ status: false, message: "" })}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setSnackBar({ status: false, message: "" })}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
