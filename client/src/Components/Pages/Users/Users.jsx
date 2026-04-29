import React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Box, CircularProgress, Typography } from "@mui/material";
import { useCompany } from "../../../Logic/queries";
import { Navigate } from "react-router-dom";
import moment from "moment";
import UsersTable from "./UsersTable";

export default function Users() {
  const { data: company, isLoading: companyLoading } = useCompany();

  const isMother =
    !!company?._id && company._id === import.meta.env.VITE_LOCHERE_ID;

  const {
    data: users,
    isLoading: areUsersLoading,
    isError: areUsersError,
  } = useQuery(
    ["users"],
    async () =>
      await axios
        .get("/api/profiles")
        .then((res) => {
          if (res.status === 200) {
            return res.data.map((user) => {
              return {
                id: user._id,
                name: `${user.name.first} ${user.name.last}`,
                email: user.email,
                companyName: user.company.name,
                companyId: user.company._id,
                joinDate: moment(user.user.joinDate).format(
                  "MMMM Do YYYY, h:mm a"
                ),
                blocked: user.blocked,
                lastSeen: user.lastSeen
                  ? moment(user.lastSeen).format("MMMM Do YYYY, h:mm a")
                  : "N/A",
              };
            });
          } else return [];
        }),
    { enabled: isMother }
  );

  if (companyLoading) return null;
  if (!isMother) return <Navigate to="/not_authorized" replace />;

  if (areUsersLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 20,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (areUsersError) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 20,
        }}
      >
        <Typography variant="h5">Error retrieving users.</Typography>
      </Box>
    );
  }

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
          Users
        </Typography>
      </Box>

      <UsersTable users={users} areUsersLoading={areUsersLoading} />
    </Box>
  );
}
