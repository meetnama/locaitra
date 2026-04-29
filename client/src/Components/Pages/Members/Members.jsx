import * as React from "react";
import MembersTable from "./MembersTable";
import { Box, Button, Typography } from "@mui/material";
import Invite from "./Invite";
import { useCompany, useMember } from "../../../Logic/queries";
import { useNavigate } from "react-router-dom";

export default function Members() {
  const navigate = useNavigate();

  const { data: member } = useMember();
  const { data: company } = useCompany();

  const canEdit = () => {
    if (
      member?.profileID === company?.owner?.profile ||
      member?.permission?.Members?.canEdit
    ) {
      return true;
    } else return false;
  };

  if (member?.permission?.Members?.canView === "None") {
    return navigate("/not_authorized");
  }

  return (
    <div>
      <Box
        sx={{
          mb: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h4" fontWeight="bold">
          Members
        </Typography>

        {canEdit() && (
          <Box display="flex">
            <Invite>
              <Button
                variant="contained"
                sx={{ color: "white", fontWeight: "bold" }}
              >
                Invite
              </Button>
            </Invite>
          </Box>
        )}
      </Box>

      <Box>
        <MembersTable />
      </Box>
    </div>
  );
}
