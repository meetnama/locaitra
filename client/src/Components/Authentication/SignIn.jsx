import React, { useState, useEffect } from "react";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Link from "@mui/material/Link";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import { Navigate } from "react-router-dom";
import WelcomePage from "../Pages/Company/WelcomePage";
import axios from "axios";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import { useNavigate, useLocation } from "react-router-dom";

import {
  FormControl,
  InputLabel,
  OutlinedInput,
  InputAdornment,
  IconButton,
  FormHelperText,
  Container,
  CircularProgress,
} from "@mui/material";
import { useTheme } from "@mui/material";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useUser, useCompany } from "../../Logic/queries";

export default function SignIn(props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  let location = useLocation();
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const comingFrom = location.hash.replace("#redirect", "");
  const { data: companyQuery, isLoading } = useCompany();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerErrors] = useState({});

  const { data: user } = useUser();
  const { data: company } = useCompany();

  const signInUser = useMutation(
    async (credentials) => {
      return await axios
        .post("/api/users/login", credentials)
        .catch((error) => {
          setServerErrors(error.response.data);
        });
    },
    {
      onSuccess: (data) => {
        if (data !== undefined) {
          const { userData } = data?.data; // extract user data from response data
          // After sign-in, redirect to the previous page
          if (comingFrom) {
            navigate(comingFrom);
          }
          queryClient.setQueryData(["user"], userData);
          queryClient.invalidateQueries(["company"]);
          queryClient.invalidateQueries(["profile"]);
          window.history.replaceState(null, null, window.location.pathname);
        }
      },
    }
  );

  const schema = yup.object().shape({
    email: yup.string().email("Wrong email format").required("Required"),
    password: yup
      .string()
      .required("Required")
      .min(6, "Not less than 6 fields"),
  });

  const {
    handleSubmit,
    formState: { errors },
    control,
  } = useForm({
    defaultValues: {
      email: "",
      password: "",
    },
    resolver: yupResolver(schema),
  });

  const onSubmit = async (data) => {
    signInUser.mutate(data);
  };

  useEffect(() => {
    setServerErrors(props.errors);
  }, [props.errors]);

  if (!user?.isAuthenticated) {
    return (
      <div>
        <Grid
          container
          component="main"
          sx={{
            height: "100vh",
            backgroundColor: "transparent",
            boxShadow: "none",
            backgroundImage: darkMode
              ? "url(https://storage.googleapis.com/locaitra_bucket/UI/locaitra_background.jpg)"
              : "url(https://storage.googleapis.com/locaitra_bucket/UI/locaitra_background_light.jpeg)",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <Grid item xs={false} sm={4} md={7} sx={{}} />
          <Grid
            item
            xs={12}
            sm={8}
            md={5}
            // component={Paper}
            elevation={6}
            square="true"
            sx={{
              position: "relative",
              backgroundColor: {
                xs: darkMode ? "rgba(6,47,55, 0.5)" : "rgba(50, 100, 110, 0.1)",
                sm: darkMode ? "rgba(6,47,55, 0.5)" : "rgba(50, 100, 110, 0.1)",
                md: "transparent",
              },
              boxShadow: "none",
              backdropFilter: "blur(10px)",
            }}
          >
            <Box
              sx={{
                mx: 4,
                mt: 15,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <Link href="/">
                <img
                  src={
                    darkMode
                      ? "https://storage.googleapis.com/lochere_bucket/locaitra_logo_3.png"
                      : "https://storage.googleapis.com/lochere_bucket/locaitra_logo_light.png"
                  }
                  width={180}
                  alt="Locaitra logo"
                />
              </Link>

              <Container maxWidth="xs" sx={{ color: "inherit" }}>
                <Box
                  sx={{
                    textAlign: "left",
                    width: "100%",
                  }}
                >
                  <Typography
                    component="h1"
                    sx={{
                      color: "inherit",
                      mt: 12,
                      textAlign: "left",
                      fontSize: 20,
                    }}
                  >
                    Sign in
                  </Typography>
                </Box>

                <form noValidate onSubmit={handleSubmit(onSubmit)}>
                  <Controller
                    render={({ field }) => (
                      <TextField
                        value={field.value}
                        onChange={field.onChange}
                        inputRef={field.ref}
                        variant="outlined"
                        margin="normal"
                        fullWidth
                        label="Email"
                        type="email"
                        autoComplete="email"
                        error={Boolean(errors?.email || serverError?.email)}
                        helperText={
                          errors?.email?.message || serverError?.email
                        }
                        // sx={{
                        //   "& .MuiOutlinedInput-root": {
                        //     "& fieldset": {
                        //       borderColor: "lightGrey", // Change border color
                        //     },
                        //     "&:hover fieldset": {
                        //       borderColor: "#3daba6", // Change border color on hover
                        //     },
                        //     "&.Mui-focused fieldset": {
                        //       borderColor: "#3daba6", // Change border color when focused
                        //     },
                        //   },
                        //   "& .MuiFormLabel-root": {
                        //     color: "white", // Change label color in all states
                        //   },
                        //   "& .MuiFormLabel-root.Mui-focused": {
                        //     color: "#3daba6", // Change label color when focused
                        //   },
                        //   "& .MuiInputBase-input": {
                        //     color: "white", // Change input text color
                        //   },
                        // }}
                      />
                    )}
                    control={control}
                    name="email"
                    rules={{ required: true }}
                  />

                  <Controller
                    render={({ field }) => (
                      <FormControl
                        fullWidth
                        variant="outlined"
                        sx={{
                          mt: 1,
                          // "& .MuiOutlinedInput-root": {
                          //   "& fieldset": {
                          //     borderColor: "white", // Change border color
                          //   },
                          //   "&:hover fieldset": {
                          //     borderColor: "#3daba6", // Change border color on hover
                          //   },
                          //   "&.Mui-focused fieldset": {
                          //     borderColor: "#3daba6", // Change border color when focused
                          //   },
                          // },
                          // "& .MuiFormLabel-root.Mui-focused": {
                          //   color: "white", // Change label color when focused
                          // },
                          // "& .MuiInputBase-input": {
                          //   color: "white", // Change input text color
                          // },
                        }}
                      >
                        <InputLabel
                          htmlFor="standard-adornment-password"
                          error={Boolean(errors.password || serverError?.password)}
                          // sx={{ color: "white" }}
                        >
                          Password
                        </InputLabel>
                        <OutlinedInput
                          type={showPassword ? "text" : "password"}
                          error={Boolean(errors.password || serverError?.password)}
                          required
                          fullWidth
                          name="password"
                          label="Password"
                          id="password"
                          autoComplete="current-password"
                          value={field.value}
                          onChange={field.onChange}
                          inputRef={field.ref}
                          helpertext={
                            errors.password?.message || serverError?.password
                          }
                          endAdornment={
                            <InputAdornment position="end">
                              <IconButton
                                aria-label="toggle password visibility"
                                onClick={() => setShowPassword(!showPassword)}
                                onMouseDown={() => setShowPassword(false)}
                                sx={
                                  {
                                    // color: "white",
                                  }
                                }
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
                          error={Boolean(errors.password || serverError?.password)}
                        >
                          {errors.password?.message || serverError?.password}
                        </FormHelperText>
                      </FormControl>
                    )}
                    control={control}
                    name="password"
                    rules={{ required: true }}
                  />

                  <Button
                    sx={{ mt: 2, color: "white", fontWeight: "bold" }}
                    type="submit"
                    fullWidth
                    variant="contained"
                    size="large"
                  >
                    Log in
                  </Button>
                  <Grid container sx={{ mt: "5px" }}>
                    <Grid item xs>
                      <Link
                        href="/forgot_password"
                        variant="body2"
                        sx={{ color: "inherit" }}
                      >
                        Forgot Password?
                      </Link>
                    </Grid>
                    <Grid item>
                      <Link
                        href={"/signup"}
                        variant="body2"
                        sx={{ color: "inherit" }}
                      >
                        Sign up
                      </Link>
                    </Grid>
                  </Grid>
                </form>
              </Container>
            </Box>
          </Grid>
        </Grid>
        {/* {screenWidth > 600 && (
          <Box
            sx={{
              position: "absolute",
              bottom: 0,
              left: 40,
              p: 2,
              color: "white",
            }}
          >
            <div style={{ textAlign: "center", color: "white" }}>
              <Typography
                variant="subtitle1"
                sx={{ color: "white", fontSize: 14 }}
              >
                Powered by{" "}
                <Link
                  target="_blank"
                  rel="noopener"
                  style={{
                    color: "white",
                    fontWeight: "bold",
                    cursor: "pointer",
                    fontSize: 16,
                  }}
                  href="https://www.google.com/"
                >
                  Mother_Company
                </Link>
              </Typography>
            </div>
          </Box>
        )} */}
      </div>
    );
  }

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!user.emailVerified) {
    return (
      <Box
        sx={{
          // mt: 10,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <MailOutlineIcon color="secondary" sx={{ fontSize: 100 }} />
        <Typography fontWeight="bold" variant="h4">
          Please verify your email.
        </Typography>
        <Typography>Verification email was sent to {user.email}</Typography>
      </Box>
    );
  }

  if (!companyQuery?.stepperCompleted) {
    return <Navigate to="/welcome" />;
  }

  return (
    <Navigate
      to={
        company?._id === import.meta.env.VITE_LOCHERE_ID
          ? "/assignments"
          : "/projects"
      }
    />
  );
}
