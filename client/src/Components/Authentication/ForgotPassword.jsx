import React, { useEffect, useState } from "react";
import {
  Link,
  Grid,
  TextField,
  Typography,
  Container,
  Box,
  Alert,
} from "@mui/material";
import LoadingButton from "@mui/lab/LoadingButton";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import axios from "axios";

export default function ForgotPassword(props) {
  const [serverError, setServerErrors] = useState({});
  const [emailSent, setEmailSent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {}, [emailSent]);

  const schema = yup.object().shape({
    email: yup.string().email("wrong-email").required("required"),
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  const onSubmit = (data) => {
    setLoading(true);
    axios
      .post("/api/users/forgot_password", {
        email: data.email,
        emailSubject: "Locaitra Password Reset",
      })
      .then((res) => {
        if (res.status === 200) {
          setServerErrors({});
          setLoading(false);
          setEmailSent(true);
        }
      })
      .catch((error) => {
        setServerErrors(error.response.data);
        setLoading(false);
      });
  };

  return (
    <Container component="main" maxWidth="xs">
      <div>
        <Typography component="h1" variant="h5">
          Forgot your password?
        </Typography>

        {emailSent && (
          <Box mt="24px">
            <Alert variant="filled" severity="info" sx={{ color: "white" }}>
              A password reset email has been sent.
            </Alert>
          </Box>
        )}
        {!emailSent && (
          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            <Controller
              render={({ field }) => (
                <TextField
                  value={field.value}
                  onChange={field.onChange}
                  inputRef={field.ref}
                  variant="outlined"
                  rules={{ required: true }}
                  margin="normal"
                  fullWidth
                  label="Email"
                  autoComplete="email"
                  error={Boolean(errors?.email || serverError?.email)}
                  helperText={errors?.email?.message || serverError?.email}
                />
              )}
              control={control}
              name="email"
              rules={{ required: true }}
              defaultValue={""}
            />

            <LoadingButton
              sx={{ color: "white", fontWeight: "bold", mt: 1 }}
              type="submit"
              fullWidth
              variant="contained"
              color="primary"
              disabled={emailSent}
              loading={loading}
              loadingPosition="start"
            >
              Submit
            </LoadingButton>

            <Grid container sx={{ mt: "5px" }}>
              <Grid item xs></Grid>
              <Grid item>
                <Link href="/" variant="body2" color="inherit">
                  Login
                </Link>
              </Grid>
            </Grid>
          </form>
        )}
      </div>
    </Container>
  );
}
