import React, { useState, useEffect } from "react";
import AssignmentsTable from "./AssignmentsTable";
import { Box, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useCompany, useMember, useProfile } from "../../../Logic/queries";
import { useNavigate } from "react-router-dom";
import AssignmentIcon from "@mui/icons-material/Assignment";

export default function Assignments(props) {
  const navigate = useNavigate();

  const { data: member, isLoading: isMemberLoading } = useMember();
  const { data: company, isLoading: isCompanyLoading } = useCompany();
  const { data: profile } = useProfile();

  const [filter, setFilter] = useState("Created");
  const [canView, setCanView] = useState();
  const [isAdmin, setIsAdmin] = useState(false);

  const { data: requests, isLoading: areRequestsLoading } = useQuery(
    ["requests", filter],
    async () => {
      const userIsPM = member?.permission?.Assignments?.canView;

      const params = { status: filter }; // Base params

      // Filter assignments based on user role and filter
      if (filter === "Accepted" && userIsPM) {
        params.assignee = profile?._id; // Only PM sees their assigned tasks
      } else if (
        (filter === "Completed" || filter === "Cancelled") &&
        userIsPM
      ) {
        params.assignee = profile?._id; // Only PM sees their completed/cancelled tasks
      }

      const response = await axios.get("/api/tasks/requests", { params });
      return response.data;
    },
    { enabled: !!profile?._id && !!company?._id && !!member?._id }
  );

  const { data: stats } = useQuery(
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
    if (isMemberLoading === false && isCompanyLoading === false) {
      if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
        if (
          member?.permission?.isAdmin ||
          company?.owner?.profile === profile?._id
        ) {
          setIsAdmin(true);
          setCanView(true);
        } else setIsAdmin(false);

        if (member?.permission?.Assignments?.canView === "None") {
          setCanView(false);
        }
      } else {
        setCanView(false);
      }
    }
  }, [isMemberLoading, isCompanyLoading, member, company, profile?._id]);

  if (canView === false) {
    return navigate("/not_authorized");
  }

  if (areRequestsLoading || isMemberLoading || isCompanyLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mt: 6,
        }}
      >
        <CircularProgress />
      </Box>
    );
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
          Assignments
        </Typography>
      </Box>

      <Stack direction="row" spacing={1} sx={{ my: 3 }}>
        <Chip
          label={`Created${stats?.created > 0 ? `: ${stats?.created}` : ""}`}
          variant={filter === "Created" ? "contained" : "outlined"}
          onClick={() => {
            setFilter("Created");
          }}
        />
        <Chip
          label={`Accepted${stats?.accepted > 0 ? `: ${stats?.accepted}` : ""}`}
          variant={filter === "Accepted" ? "contained" : "outlined"}
          onClick={() => {
            setFilter("Accepted");
          }}
        />
        <Chip
          label={`Revision${stats?.revision > 0 ? `: ${stats?.revision}` : ""}`}
          variant={filter === "Revision" ? "contained" : "outlined"}
          onClick={() => {
            setFilter("Revision");
          }}
        />
        <Chip
          label={`Completed`}
          variant={filter === "Completed" ? "contained" : "outlined"}
          onClick={() => {
            setFilter("Completed");
          }}
        />
        <Chip
          label="Cancelled"
          variant={filter === "Cancelled" ? "contained" : "outlined"}
          onClick={() => {
            setFilter("Cancelled");
          }}
        />
      </Stack>

      {requests?.length === 0 ? (
        <Box sx={{ textAlign: "center", mt: 10 }}>
          <AssignmentIcon sx={{ fontSize: 100, color: "text.secondary" }} />
          <Typography variant="h6" color="text.secondary">
            No assignments found
          </Typography>
        </Box>
      ) : (
        <AssignmentsTable isAdmin={isAdmin} requests={requests} />
      )}
    </div>
  );
}
