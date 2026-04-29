import React, { useState, useEffect } from "react";
import {
  TextField,
  Link,
  Grid,
  Typography,
  Container,
  Box,
  FormControl,
  InputLabel,
  OutlinedInput,
  InputAdornment,
  IconButton,
  FormHelperText,
  Alert,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import axios from "axios";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import queryString from "query-string";
import { LoadingButton } from "@mui/lab";

export default function Signup(props) {
  const [serverError, setServerErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [company, setCompany] = useState({});
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [signingUp, setSigningUp] = useState(false);
  const [signedUp, setSignedUp] = useState(false);
  const [user, setUser] = useState(false);

  const { joining, token } = queryString.parse(window?.location.search);

  useEffect(() => {
    if (token) {
      axios.post("/api/members/find_token", { token: token }).then((res) => {
        setCompany(res.data.company);
        setInviteeEmail(res.data.inviteeEmail);
      });
    }
    return () => {
      setCompany({});
    };
  }, [token]);

  const schema = yup.object().shape({
    first: yup
      .string()
      .required("Required")
      .min(2, "Not less than 2 letters")
      .max(15, "Not more than 15 letters"),
    last: yup
      .string()
      .required("Required")
      .min(2, "Not less than 2 letters")
      .max(15, "Not more than 15 letters"),
    email:
      inviteeEmail?.length === 0 &&
      yup.string().email("Wrong Email Format").required("Required"),
    password: yup
      .string()
      .required("Required")
      .min(6, "Not less than 6 fields"),
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  const onSubmit = async (data) => {
    setSigningUp(true);

    let signUpData = { ...data };
    setUser(signUpData);

    if (inviteeEmail?.length > 0) {
      signUpData.email = inviteeEmail;
    }

    await axios
      .post("/api/users/register", {
        ...signUpData,
        joining,
        company: company._id,
        joinDate: new Date().toISOString(),
      })
      .then((res) => {
        if (res.status === 200) {
          setServerErrors({});
          setSignedUp(true);
        }
      })
      .catch((error) => {
        setServerErrors(error.response.data);
        setSigningUp(false);
      });
  };

  useEffect(() => {}, [props.errors]);

  return (
    <Container component="main" maxWidth="xs">
      <Box>
        <Typography sx={{ mb: 2 }} component="h1" variant="h5">
          {joining ? `Joining ${company?.name}` : "Sign up"}
        </Typography>

        {signedUp && (
          <Box sx={{ my: 3 }}>
            <Alert severity="info" variant="filled" sx={{ color: "white" }}>
              <Typography fontWeight="bold">
                A verification email has been sent to your inbox.
              </Typography>
              <Typography>Check your inbox at {user.email}</Typography>
            </Alert>
          </Box>
        )}
        {!signedUp && (
          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  render={({ field }) => (
                    <TextField
                      value={field.value}
                      onChange={field.onChange}
                      inputRef={field.ref}
                      variant="outlined"
                      rules={{ required: true }}
                      fullWidth
                      name="firstName"
                      label="First name"
                      error={errors?.first && true}
                      helperText={errors?.first?.message}
                      disabled={signingUp}
                    />
                  )}
                  control={control}
                  name="first"
                  rules={{ required: true }}
                  defaultValue={""}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller
                  render={({ field }) => (
                    <TextField
                      value={field.value}
                      onChange={field.onChange}
                      inputRef={field.ref}
                      variant="outlined"
                      rules={{ required: true }}
                      fullWidth
                      name="lastName"
                      id="lastName"
                      label="Last name"
                      autoComplete="family-name"
                      error={errors?.last && true}
                      helperText={errors?.last?.message}
                      disabled={signingUp}
                    />
                  )}
                  control={control}
                  name="last"
                  rules={{ required: true }}
                  defaultValue={""}
                />
              </Grid>
              <Grid item xs={12}>
                <Controller
                  render={({ field }) => (
                    <TextField
                      value={
                        inviteeEmail?.length > 0 ? inviteeEmail : field.value
                      }
                      disabled={inviteeEmail?.length > 0}
                      onChange={field.onChange}
                      inputRef={field.ref}
                      variant="outlined"
                      rules={{ required: true }}
                      fullWidth
                      id="email"
                      type="email"
                      label={inviteeEmail?.length > 0 ? "" : "Email"}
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
              </Grid>
              <Grid item xs={12}>
                <Controller
                  render={({ field }) => (
                    <FormControl variant="outlined" style={{ width: "100%" }}>
                      <InputLabel
                        htmlFor="standard-adornment-password"
                        error={
                          (errors.password && true) ||
                          (serverError.password && true)
                        }
                      >
                        Password
                      </InputLabel>
                      <OutlinedInput
                        type={showPassword ? "text" : "password"}
                        disabled={signingUp}
                        error={
                          (errors.password && true) ||
                          (serverError.password && true)
                        }
                        variant="outlined"
                        required
                        fullWidth
                        name="password"
                        label="Password"
                        id="password"
                        autoComplete="new-password"
                        value={field.value}
                        onChange={field.onChange}
                        inputRef={field.ref}
                        endAdornment={
                          <InputAdornment position="end">
                            <IconButton
                              aria-label="toggle password visibility"
                              onClick={() => setShowPassword(!showPassword)}
                              onMouseDown={() => setShowPassword(false)}
                            >
                              {showPassword ? (
                                <Visibility />
                              ) : (
                                <VisibilityOff />
                              )}
                            </IconButton>
                          </InputAdornment>
                        }
                      />
                      <FormHelperText
                        error={
                          (errors.password && true) ||
                          (serverError.password && true)
                        }
                      >
                        {errors.password?.message || serverError.password}
                      </FormHelperText>
                    </FormControl>
                  )}
                  control={control}
                  name="password"
                  rules={{ required: true }}
                  defaultValue={""}
                />
              </Grid>
            </Grid>
            <LoadingButton
              sx={{ mt: 2, color: "white", fontWeight: "bold" }}
              type="submit"
              fullWidth
              variant="contained"
              color="primary"
              loading={signingUp}
            >
              {joining ? "Join" : "Submit"}
            </LoadingButton>
            {!joining && (
              <Grid container justifyContent="flex-end" sx={{ mt: "5px" }}>
                <Grid item>
                  <Link href="/" variant="body2" sx={{ color: "inherit" }}>
                    Already have an account? Sign in
                  </Link>
                </Grid>
              </Grid>
            )}
          </form>
        )}
      </Box>
    </Container>
  );
}
