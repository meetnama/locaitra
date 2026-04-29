import React, { useRef, useState, useEffect } from "react";
import {
  Box,
  TextField,
  Container,
  Button,
  CircularProgress,
  Alert,
  Paper,
  Typography,
  Avatar,
  Divider,
} from "@mui/material";
import axios from "axios";
import Snackbar from "@mui/material/Snackbar";
import { useUser, useProfile } from "./../../Logic/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ImageIcon from "@mui/icons-material/Image";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DeleteIcon from "@mui/icons-material/Delete";

export default function Account(props) {
  const queryClient = useQueryClient();
  const picRef = useRef(false);

  const { data: user } = useUser();
  const { data: profile } = useProfile();

  const [isLoading, setIsLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    msg: "",
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [disableSaveButton, setDisableSaveButton] = useState(false);

  const [account, setAccount] = useState({
    _id: user?._id,
    first: user?.name.first,
    last: user?.name.last,
    email: user?.email,
    photo: "",
  });

  useEffect(() => {
    if (
      JSON.stringify({ first: account.first, last: account.last }) !==
      JSON.stringify(user?.name)
    ) {
      setDisableSaveButton(false);
    } else setDisableSaveButton(true);
  }, [user, account]);

  const updateUser = useMutation(
    (account) => {
      setIsLoading(true);

      return axios.post("/api/users/update", account);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["user"]);
        queryClient.invalidateQueries(["profile"]);
        setSnackbar({
          open: true,
          msg: "Profile updated",
        });
        setIsLoading(false);
      },
    }
  );

  const handleSnackBarClose = (event, reason) => {
    if (reason === "clickaway") {
      return;
    }

    setSnackbar({
      open: false,
      msg: "",
    });
  };

  const handleSubmit = () => {
    updateUser.mutate(account);
  };

  const uploadImage = () => {
    const file = picRef.current.files[0];
    setUploadingPhoto(true);
    const upload = () => {
      try {
        console.log("uploading photo", file);
        const data = new FormData();
        data.append("file", file);
        data.append("width", 300);
        data.append("bucket", import.meta.env.VITE_GCP_BUCKET);
        data.append("name", file.name);
        data.append("saveFileObject", false);
        data.append("folder", "profiles");
        data.append("notImage", false);

        console.log("formdata", data);

        axios
          .post("/api/storage/upload", data)
          .then((res1) => {
            if (res1.status === 200) {
              axios
                .post("/api/profiles/photo", {
                  profileId: profile?._id,
                  photo: res1.data.link,
                })
                .then((res) => {
                  if (res.status === 200) {
                    queryClient.invalidateQueries("company");

                    setUploadingPhoto(false);
                    setSnackbar({
                      open: true,
                      msg: "Profile photo updated",
                    });
                  }
                });
            }
          })
          .catch((error) => {
            console.error(JSON.stringify(error));
          });
      } catch (error) {
        console.error(JSON.stringify(error));
      }
    };

    // delete old logo
    if (profile?.photo) {
      axios
        .delete("/api/storage/", {
          params: {
            bucket: import.meta.env.VITE_GCP_BUCKET,
            filePath: profile?.photo?.split("bucket/")[1],
          },
        })
        .then((res) => {
          if (res.status === 200) {
            console.log("old photo deleted");
            upload();
          }
        })
        .catch((error) => {
          console.error(JSON.stringify(error));
        });
    } else upload();
  };

  const removePhoto = async () => {
    setRemovingPhoto(true);
    await axios
      .delete("/api/storage/", {
        params: {
          bucket: import.meta.env.VITE_GCP_BUCKET,
          filePath: profile?.photo.split("bucket/")[1],
        },
      })
      .then((res) => {
        if (res.status === 200) {
          axios
            .post("/api/profiles/photo", {
              profileId: profile?._id,
              photo: null,
            })
            .then((res) => {
              if (res.status === 200) {
                queryClient.invalidateQueries("profile");
                setRemovingPhoto(false);
              }
            });
        }
      })
      .catch((error) => {
        console.error(JSON.stringify(error));
      });
  };

  const UploadProfilePhoto = () => {
    return (
      <Paper variant="outlined" sx={{ p: 1, mb: 3 }}>
        <Box display="flex" style={{ alignItems: "center" }}>
          <Box width="50%" m="auto" sx={{ mr: 3 }}>
            <Paper
              sx={{ p: 2 }}
              style={{
                backgroundColor: "grey",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {profile?.photo ? (
                <Avatar
                  src={profile?.photo}
                  alt="Company Logo"
                  sx={{ width: 80, height: 80 }}
                />
              ) : (
                <ImageIcon
                  sx={{
                    height: "80px",
                    fontSize: "70px",
                    color: "white",
                  }}
                />
              )}
            </Paper>
          </Box>
          <Box width="50%">
            <Typography fontWeight="bold">Profile Photo</Typography>
            <Typography>.png, .jpeg, .jpg</Typography>
            <Button
              size="small"
              sx={{ mt: 2 }}
              variant="outlined"
              component="label"
              startIcon={
                uploadingPhoto ? (
                  <CircularProgress size={22} />
                ) : (
                  <CloudUploadIcon />
                )
              }
              disabled={uploadingPhoto || removingPhoto}
            >
              {uploadingPhoto ? "Uploading..." : "Upload"}
              <input
                hidden
                type="file"
                name="file"
                onChange={(event) => {
                  const file = event.target.files[0];
                  if (file && file.size > 1048576) {
                    alert(
                      "File size is too large. Please select a file smaller than 1MB."
                    );
                    event.target.value = null; // reset the file input to clear the selected file
                  } else {
                    uploadImage();
                  }
                }}
                id="getFile"
                ref={picRef}
                accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/x-icon,image/vnd.microsoft.icon"
                maxsize={1048576}
              />
            </Button>

            {profile?.photo?.length > 0 && (
              <Button
                size="small"
                color="error"
                sx={{ mt: 2, ml: 1 }}
                variant="outlined"
                component="label"
                startIcon={
                  removingPhoto ? (
                    <CircularProgress size={22} />
                  ) : (
                    <DeleteIcon />
                  )
                }
                disabled={removingPhoto || uploadingPhoto}
                onClick={() => removePhoto()}
              >
                Remove
              </Button>
            )}
          </Box>
        </Box>
      </Paper>
    );
  };

  return (
    <div>
      <Box>
        <h1>Profile Settings</h1>
      </Box>

      <Container maxWidth="sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <UploadProfilePhoto />

          <Divider sx={{ my: 3 }} />

          <Box>
            <TextField
              variant="outlined"
              fullWidth
              type="text"
              label="First Name"
              value={account?.first}
              onChange={(v) =>
                setAccount({ ...account, first: v.target.value })
              }
            />
          </Box>

          <Box mt="16px">
            <TextField
              variant="outlined"
              fullWidth
              type="text"
              label="Last Name"
              value={account?.last}
              onChange={(v) => setAccount({ ...account, last: v.target.value })}
            />
          </Box>

          <Box mt="16px">
            <TextField
              variant="outlined"
              fullWidth
              type="email"
              label="Email"
              name="noAutoFill"
              value={account?.email}
              onChange={(v) =>
                setAccount({ ...account, email: v.target.value })
              }
              disabled
            />
          </Box>

          <Button
            sx={{ mt: 2 }}
            variant="contained"
            color="primary"
            disabled={
              disableSaveButton ||
              account?.first?.length <= 0 ||
              account?.last?.length <= 0 ||
              isLoading === true
            }
            type="submit"
            fullWidth
          >
            {!isLoading ? "Save" : <CircularProgress size={22} />}
          </Button>
        </form>
      </Container>

      <Snackbar
        open={snackbar.open}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        autoHideDuration={3000}
        onClose={handleSnackBarClose}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={handleSnackBarClose}
        >
          {snackbar.msg}
        </Alert>
      </Snackbar>
    </div>
  );
}
