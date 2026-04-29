import * as React from "react";
import { Typography, Container, Box } from "@mui/material";
import Company from "./Company";

export default function WelcomePage() {
  return (
    <Container sx={{ mt: 10 }}>
      <Box sx={{ textAlign: "center", mb: 6 }}>
        <Typography variant="h4" fontWeight="bold">
          Welcome to LOC<span style={{ color: "#3daba6" }}>AI</span>TRA
        </Typography>
        <Typography sx={{ mt: 2 }}>
          We're excited to have you on board. To get started, please take a
          moment to fill your company profile.
        </Typography>
      </Box>
      <Company welcome={true} />
    </Container>
  );
}
