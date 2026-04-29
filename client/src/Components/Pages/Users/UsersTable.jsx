import React, { useState } from "react";
import Box from "@mui/material/Box";
import { DataGrid } from "@mui/x-data-grid";
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";

export default function UsersTable({ users, areUsersLoading }) {
  const queryClient = useQueryClient();

  const [manageUser, setManageUser] = useState({ status: false });
  const [blocked, setBlocked] = useState({
    reason: "",
  });

  const columns = [
    {
      field: "name",
      headerName: "Name",
      width: 150,
    },
    {
      field: "email",
      headerName: "Email",
      width: 250,
    },
    {
      field: "Company",
      headerName: "company",
      width: 250,
      renderCell: (params) => {
        // Use renderCell
        return (
          <Link
            sx={{ fontWeight: "bold" }}
            href={`/clients/${params.row.companyId}`}
          >
            {params.row.companyName}
          </Link>
        );
      },
    },
    {
      field: "joinDate",
      headerName: "Join date",
      width: 230,
    },
    {
      field: "blocked",
      headerName: "Status",
      width: 80,
      renderCell: (params) => {
        return params.row.blocked.status ? "Blocked" : "Active";
      },
    },
    {
      field: "lastSeen",
      headerName: "Last seen",
      width: 230,
    },
    {
      field: "action",
      headerName: "Manage",
      width: 100,
      renderCell: (params) => {
        return (
          <IconButton
            onClick={() => {
              setBlocked(params.row.blocked);
              setManageUser({ status: true, user: params.row });
            }}
          >
            <ManageAccountsIcon />
          </IconButton>
        );
      },
    },
  ];

  const handleClose = () => {
    setBlocked({
      reason: "",
    });
    setManageUser({ status: false });
  };

  const handleBlock = async () => {
    if (window.confirm("Are you sure you want to block the user?")) {
      let updatedProfile = {
        _id: manageUser.user.id,
        blocked: {
          status: true,
          reason: blocked.reason,
        },
      };
      let results = await axios.put("/api/profiles", updatedProfile);
      if (results.status === 200) {
        queryClient.invalidateQueries(["users"]);
        handleClose();
      }
    }
  };

  const handleUnblock = async () => {
    if (window.confirm("Are you sure you want to unblock the user?")) {
      let updatedProfile = {
        _id: manageUser.user.id,
        blocked: {
          status: false,
          reason: blocked.reason,
        },
      };
      let results = await axios.put("/api/profiles", updatedProfile);
      if (results.status === 200) {
        queryClient.invalidateQueries(["users"]);
        handleClose();
      }
    }
  };

  return (
    <Box sx={{ width: "100%" }}>
      {areUsersLoading && "loading data..."}
      <DataGrid
        loading={areUsersLoading}
        rows={users}
        columns={columns}
        initialState={{
          pagination: {
            paginationModel: {
              pageSize: 20,
            },
          },
        }}
        pageSizeOptions={[10, 20, 30]}
        disableRowSelectionOnClick
      />

      {manageUser.user && (
        <Dialog
          open={manageUser.status}
          onClose={() => handleClose()}
          fullWidth
        >
          <DialogTitle>Manage User: {manageUser.user.email}</DialogTitle>
          <DialogContent>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
              }}
            >
              <Checkbox
                checked={blocked.status}
                onChange={(e) =>
                  setBlocked({
                    ...blocked,
                    status: e.target.checked,
                  })
                }
              />
              <Typography sx={{ ml: 1 }}>Block user</Typography>
            </Box>
            <TextField
              disabled={!blocked.status}
              sx={{ mt: 2 }}
              fullWidth
              label="Reason"
              multiline
              value={blocked.reason}
              onChange={(e) =>
                setBlocked({
                  ...blocked,
                  reason: e.target.value,
                })
              }
            />
          </DialogContent>
          <DialogActions>
            <Button variant="outlined" onClick={() => handleClose()}>
              Cancel
            </Button>
            {manageUser.user.blocked.status ? (
              <Button
                color="success"
                variant="contained"
                onClick={() => handleUnblock()}
                disabled={blocked?.status === true}
              >
                Unblock
              </Button>
            ) : (
              <Button
                color="error"
                variant="contained"
                disabled={blocked?.reason?.length < 40}
                onClick={() => handleBlock()}
              >
                Block
              </Button>
            )}
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
