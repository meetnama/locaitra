import React from "react";
import WarningIcon from "@mui/icons-material/Warning";
import { Box, Typography } from "@mui/material";

export default function NotAuth() {
  return (
    <Box style={{ textAlign: "center" }}>
      <WarningIcon sx={{ fontSize: 50, mt: 5 }} color="secondary" />
      <Typography variant="h6">
        You're not authorized to access this page.
      </Typography>
    </Box>
  );
}
