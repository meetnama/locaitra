import { Box, Link } from "@mui/material";
import React from "react";

export default function NotFound() {
  return (
    <Box style={{ textAlign: "center" }}>
      <h3 style={{ marginTop: 50 }}>404</h3>
      <Link href="/" sx={{}}>
        Go Home
      </Link>
      <Box sx={{ mt: 5 }}>
        <img
          src="https://storage.googleapis.com/locaitra_bucket/lost.gif"
          alt="404 - page not found"
          height="400"
          style={{ marginTop: 10 }}
        />
      </Box>
    </Box>
  );
}
