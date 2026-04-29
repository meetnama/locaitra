import React, { useEffect, useState } from "react";
import {
  Button,
  Link,
  Grid,
  TextField,
  Typography,
  Container,
  Box,
  Alert,
  FormControl,
  InputLabel,
  OutlinedInput,
  IconButton,
  FormHelperText,
  InputAdornment,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import LoadingButton from "@mui/lab/LoadingButton";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

export default function RestPassword(props) {
  const [serverError, setServerErrors] = useState({});
  const [searchParams] = useSearchParams();
  let token = searchParams.get("token");

  const [user, setUser] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tokenErrors, setTokenErrors] = useState({});
  const [resetCompleted, setResetCompleted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    axios
      .post("/api/users/reset_password_token", { token: token })
      .then((res) => {
        if (res.status === 200) {
          setUser(res.data);
        }
      })
      .catch((error) => {
        setTokenErrors({ expired: "Password reset link has expired." });
      });
  }, [token]);

  const schema = yup.object().shape({
    password: yup
      .string()
      .required("required")
      .min(6, "Not less than 6 characters"),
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
      .post("/api/users/reset_password", {
        _id: user._id,
        password: data.password,
        token: token,
      })
      .then((res) => {
        if (res.status === 200) {
          setLoading(false);
          setResetCompleted(true);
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
          Reset Password
        </Typography>

        {resetCompleted && (
          <Box sx={{ mt: 2 }}>
            <Alert
              severity="success"
              variant="filled"
              sx={{ color: "white" }}
              action={
                <Link
                  href="/"
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  <Button color="inherit" size="small">
                    Login
                  </Button>
                </Link>
              }
            >
              Password reset completed.
            </Alert>
          </Box>
        )}

        {tokenErrors?.expired && (
          <Box sx={{ mt: 2 }}>
            <Alert severity="error">{tokenErrors.expired}</Alert>
          </Box>
        )}
        {!resetCompleted && (
          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            {user?.name?.first && (
              <Controller
                render={({ field }) => (
                  <TextField
                    disabled
                    onChange={field.onChange}
                    inputRef={field.ref}
                    variant="outlined"
                    rules={{ required: true }}
                    margin="normal"
                    fullWidth
                    value={user?.email}
                    label={`Reset password for ${user?.name?.first} ${user?.name?.last}`}
                  />
                )}
                control={control}
                name="email"
                rules={{ required: true }}
                defaultValue={""}
              />
            )}

            <Controller
              render={({ field }) => (
                <FormControl
                  variant="outlined"
                  fullWidth
                  required
                  sx={{ mt: 2 }}
                >
                  <InputLabel
                    htmlFor="standard-adornment-password"
                    error={
                      (errors?.password && true) ||
                      (serverError.password && true)
                    }
                  >
                    New Password
                  </InputLabel>
                  <OutlinedInput
                    type={showPassword ? "text" : "password"}
                    error={
                      (errors?.password && true) ||
                      (serverError.password && true)
                    }
                    variant="outlined"
                    name="password"
                    label="New Password"
                    id="password"
                    autoComplete="current-password"
                    onChange={field.onChange}
                    inputRef={field.ref}
                    helpertext={
                      (errors?.password && true) ||
                      (serverError.password && true)
                    }
                    endAdornment={
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="toggle password visibility"
                          onClick={() => setShowPassword(!showPassword)}
                          onMouseDown={() => setShowPassword(false)}
                        >
                          {showPassword ? <Visibility /> : <VisibilityOff />}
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
              defaultValue={""}
            />

            <LoadingButton
              sx={{ mt: 2, color: "white", fontWeight: "bold" }}
              type="submit"
              fullWidth
              variant="contained"
              color="primary"
              disabled={tokenErrors?.expired || resetCompleted}
              loading={loading}
              loadingPosition="start"
            >
              Reset Password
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
