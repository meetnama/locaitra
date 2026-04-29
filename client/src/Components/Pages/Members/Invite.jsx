import React, { useState } from "react";

import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Snackbar,
  IconButton,
  Paper,
  Typography,
  Divider,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import Chip from "@mui/material/Chip";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import isEmail from "validator/lib/isEmail";
import { LoadingButton } from "@mui/lab";
import SendIcon from "@mui/icons-material/Send";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useCompany, useProfile } from "../../../Logic/queries";
import Permissions from "./Permissions";

export default function Invite(props) {
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const { data: company } = useCompany();

  const [show, setShow] = useState(false);
  const [emails, setEmails] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(false);
  const [snackbarUpdate, setSnackbarUpdate] = useState(false);
  const [emailFieldLabel, setEmailFieldLabel] = useState("Emails");

  const initialPermissions = () => {
    if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
      return {
        Assignments: {
          name: "Assignments",
          canView: "Everything",
          canEdit: true,
          canDelete: false,
        },
        Members: {
          name: "Members",
          canView: "None",
          canEdit: false,
          canDelete: false,
        },
        Payments: {
          name: "Payments",
          canView: "None",
          canEdit: false,
          canDelete: false,
        },
      };
    } else
      return {
        Projects: {
          name: "Projects",
          canView: "Everything",
          canEdit: true,
          canDelete: true,
        },
        Members: {
          name: "Members",
          canView: "None",
          canEdit: false,
          canDelete: false,
        },
        Payments: {
          name: "Payments",
          canView: "None",
          canEdit: false,
          canDelete: false,
        },
      };
  };

  const handleSubmit = () => {
    setProcessing(true);
    axios
      .post("/api/members/invite", {
        emails: emails,
        inviter: profile.user.name,
        company: company,
        emailSubject: `${
          profile.user.name.first + " " + profile.user.name.last
        } ${"invited you to join"} ${company.name}`,
      })
      .then((res) => {
        if (res.status === 200) {
          queryClient.invalidateQueries("members");
          setProcessing(false);
          setEmails([]);
          setShow(false);
        }
      })
      .catch((error) => {
        alert(error);
        setProcessing(false);
      });
  };

  const handlePermission = (email, permissions) => {
    let newEmails = emails.map((item) => {
      if (item.email === email) {
        return {
          email: item.email,
          permission: permissions,
        };
      } else return item;
    });

    setEmails(newEmails);
  };

  const inviteSection = (
    <>
      <Autocomplete
        freeSolo
        multiple
        value={emails}
        options={[]}
        renderTags={(value, getTagProps) =>
          value.map((option, index) => (
            <Chip
              variant="outlined"
              label={option.email}
              color={isEmail(option.email) ? "primary" : "warning"}
              {...getTagProps({ index })}
              key={index}
            />
          ))
        }
        renderInput={(params) => (
          <TextField
            {...params}
            label={emailFieldLabel}
            placeholder="Emails"
            error={error && true}
            helperText={error && error}
            onChange={(e) => {
              if (isEmail(e.target.value) === true) {
                setEmailFieldLabel("Press Enter to add email");
              } else setEmailFieldLabel("Emails");
            }}
          />
        )}
        onChange={(event, value) => {
          if (value.length > 0 && value.length > emails.length) {
            if (isEmail(value.at(-1)) === false) {
              setError("Invalid email");
            } else if (isEmail(value.at(-1)) === true) {
              setError(false);
              let membersArray = value.map((email) => {
                if (email.email) {
                  return email;
                } else {
                  return { email: email, permission: initialPermissions() };
                }
              });
              setEmails(membersArray);
            }
          } else {
            setError(false);
            setEmails(value);
          }
        }}
      />

      {emails.length > 0 && (
        <Box sx={{ mt: 3 }}>
          <Paper variant="outlined">
            {emails.map((email, index) => {
              return (
                <Box>
                  <Box
                    key={index}
                    display="flex"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      p: 2,
                    }}
                  >
                    <Typography>{email.email}</Typography>

                    <Permissions
                      permissions={email?.permission}
                      member={{
                        email: email.email,
                        permission: email.permission,
                      }}
                      isInvite={true}
                      handlePermission={(email, permissions) =>
                        handlePermission(email, permissions)
                      }
                    >
                      <Button variant="outlined" color="secondary">
                        Permissions
                      </Button>
                    </Permissions>
                  </Box>
                  <Divider />
                </Box>
              );
            })}
          </Paper>
        </Box>
      )}
    </>
  );

  return (
    <div>
      <div onClick={() => setShow(true)}>{props.children}</div>
      <Dialog
        open={show}
        onClose={() => {
          setShow(!show);
        }}
        aria-labelledby="form-dialog-title"
        fullWidth
        maxWidth="sm"
      >
        <div style={{ display: "flex" }}>
          <DialogTitle className="changa">{"Invite"}</DialogTitle>
          <Box ml="auto" style={{ display: "flex", alignItems: "center" }}>
            <Box mr="25px">
              <IconButton
                aria-label="close"
                onClick={() => {
                  setShow(!show);
                }}
                style={{ padding: "0px" }}
              >
                <CloseIcon />
              </IconButton>
            </Box>
          </Box>
        </div>

        <DialogContent>{inviteSection}</DialogContent>
        {
          <DialogActions>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setProcessing(false);
                setEmails([]);
                setError(false);
                setShow(false);
              }}
            >
              Cancel
            </Button>
            <LoadingButton
              onClick={handleSubmit}
              disabled={emails.length === 0}
              variant="contained"
              color="primary"
              loading={processing}
              loadingPosition="start"
              startIcon={<SendIcon />}
            >
              Send
            </LoadingButton>
          </DialogActions>
        }
      </Dialog>

      <Snackbar
        open={snackbarUpdate === "invitation-sent"}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        autoHideDuration={1800}
        onClose={() => setSnackbarUpdate("")}
        color="success"
        action={
          <>
            <IconButton
              size="small"
              aria-label="close"
              color="inherit"
              onClick={() => setSnackbarUpdate("")}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </>
        }
        severity="success"
        message="Invitation sent successfully."
      />
    </div>
  );
}
