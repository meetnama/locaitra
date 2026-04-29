import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { Button, Box, Alert, Container } from "@mui/material";
import { useParams } from "react-router-dom";
import { useUser } from "./../../Logic/queries";

export default function Join() {
  const params = useParams();

  const { data: user } = useUser();
  const [company, setCompany] = useState({});

  useEffect(() => {
    axios
      .post("/api/members/find_token", { token: params.token })
      .then((res) => {
        setCompany(res.data.company);
      });

    return () => {
      setCompany({});
    };
  }, [params.token]);

  return (
    <Box sx={{ mt: 12, textAlign: "center" }}>
      <h1>
        Join <b>{company.name}</b>
      </h1>

      {!user.isAuthenticated ? (
        <Box style={{ marginLeft: "20px", marginRight: "20px" }}>
          <Link
            to={`/signup?joining=true&token=${params.token}`}
            style={{
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <Button
              style={{ fontWeight: "bold" }}
              variant="contained"
              color="primary"
            >
              Sign up
            </Button>
          </Link>
        </Box>
      ) : (
        <Container>
          <Alert severity="warning">
            You can't join more than one company with the same email address.
          </Alert>
        </Container>
      )}
    </Box>
  );
}
