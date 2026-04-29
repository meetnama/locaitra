import React from "react";
import queryString from "query-string";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  Container,
  Button,
  Box,
  Typography,
  Link,
  TextField,
  Paper,
} from "@mui/material";

export default function Verify() {
  const { token } = queryString.parse(window?.location.search);

  const [reverify, setReverify] = React.useState(false);

  const {
    data: verify,
    isError,
    isLoading,
  } = useQuery(
    ["verify"],
    async () => {
      try {
        const response = await axios.post("/api/users/verify", { token });
        // Check for successful status code (optional)
        if (response.status !== 200) {
          throw new Error("Verification failed"); // Or a more specific error message
        }
        return response.data;
      } catch (error) {
        throw error; // Re-throw the error for React Query to handle
      }
    },
    {
      enabled: !!token,
    }
  );

  console.log("iserror", isError);

  if (!token) {
    return (
      <Container sx={{ mt: 6, textAlign: "center" }}>
        <Typography sx={{ fontWeight: "bold" }} variant="h6">
          No verification code found!
        </Typography>
      </Container>
    );
  }

  return (
    <Container sx={{ mt: 6 }}>
      <Box>
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
          sx={{ mb: 6 }}
        >
          {isError && (
            <Box>
              {!reverify ? (
                <Box>
                  <Typography sx={{ mt: 3 }} fontWeight="bold" variant="h6">
                    Verification link expired.
                  </Typography>

                  <Box display="flex" sx={{ justifyContent: "center", mt: 3 }}>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        axios
                          .post("/api/users/re_verify", {
                            email: new FormData(e.target).get("email"),
                          })
                          .then((res) => {
                            if (res.status === 200) {
                              setReverify(true);
                            }
                          });
                      }}
                    >
                      <TextField
                        required
                        size="small"
                        label="Email"
                        type="email"
                        name="email"
                        onChange={(e) => console.log(e.target.value)}
                      />

                      <Button type="submit" variant="contained" sx={{ ml: 1 }}>
                        Resend
                      </Button>
                    </form>
                  </Box>
                </Box>
              ) : (
                <Typography sx={{ mt: 3 }} fontWeight="bold" variant="h6">
                  Verification email sent.
                </Typography>
              )}
            </Box>
          )}

          {isLoading && <Typography>Verifying...</Typography>}

          {verify && (
            <>
              <Box>
                <Typography sx={{ mt: 3 }} fontWeight="bold" variant="h6">
                  Thank you for verifying your email.
                </Typography>
              </Box>

              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  mt: 3,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Box>
                  <Typography component="h1" variant="h5">
                    {verify?.user?.name?.first + " " + verify?.user?.name?.last}
                  </Typography>
                  <Typography variant="subtitle2">
                    {verify?.user?.email}
                  </Typography>
                </Box>

                <Link href="/" sx={{ ml: 6 }}>
                  <Button variant="contained">Sign In</Button>
                </Link>
              </Paper>
            </>
          )}
        </Box>
      </Box>
    </Container>
  );
}
