import { Box, Typography } from "@mui/material";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import moment from "moment";
import { Navigate } from "react-router-dom";
import { useCompany } from "../../../Logic/queries";
import ClientsTable from "./ClientsTable";

export default function Clients() {
  const { data: company, isLoading: companyLoading } = useCompany();

  const isMother =
    !!company?._id && company._id === import.meta.env.VITE_LOCHERE_ID;

  const {
    data: clients,
    isLoading: isClientsLoading,
  } = useQuery(
    ["clients"],
    async () => {
      return await axios.get("/api/companies/clients").then((res) => {
        return res.data.map((c) => ({
          id: c._id,
          name: c.name || "Incomplete",
          email: c.email || "Incomplete",
          ownerName: `${c.members[0].profileID.name.first} ${c.members[0].profileID.name.last}`,
          ownerEmail: c.members[0].profileID.email,
          createdAt: moment(c.members[0].profileID.user.joinDate).format(
            "MMMM Do YYYY"
          ),
        }));
      });
    },
    { enabled: isMother }
  );

  if (companyLoading) return null;
  if (!isMother) return <Navigate to="/not_authorized" replace />;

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
          Clients
        </Typography>
      </Box>

      <ClientsTable clients={clients} isClientsLoading={isClientsLoading} />
    </Box>
  );
}
