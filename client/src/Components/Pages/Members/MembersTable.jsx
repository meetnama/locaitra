import * as React from "react";
import IconButton from "@mui/material/IconButton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import { Switch, Chip, CircularProgress, Avatar, Box } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import axios from "axios";
import { useCompany, useMember, useMembers } from "./../../../Logic/queries";
import { useQueryClient } from "@tanstack/react-query";
import Permissions from "./Permissions";

function Row(props) {
  const { profileID, status, active, email, photo } = props.member;
  const queryClient = useQueryClient();
  const { data: company } = useCompany();
  const { data: member } = useMember();

  const [deleting, setDeleting] = React.useState(false);
  const [activating, setActivating] = React.useState(false);

  const handleDeleteMember = () => {
    if (window.confirm(`Are you sure you want to delete ${email}?`)) {
      setDeleting(true);
      axios
        .put("/api/members/remove_member", {
          companyId: company?._id,
          memberId: props.member?._id,
          permissionId: props.member?.permission?._id,
          email: email,
        })
        .then(async (response) => {
          if (response.data.modifiedCount === 1) {
            await queryClient.invalidateQueries(["members"]);
            return setDeleting(false);
          }

          if (response.data.modifiedCount === 0) {
            console.log("try again");
          }
        })
        .catch((error) => console.error(error));
    }
  };

  const handleActiveChange = (active) => {
    setActivating(true);
    axios
      .put("/api/members/change_role", {
        companyId: company?._id,
        memberId: props.member?._id,
        active: active,
      })
      .then(async (res) => {
        if (res.status === 200) {
          if (res.data.modifiedCount === 1) {
            await queryClient.invalidateQueries(["members"]);
            return setActivating(false);
          }
        }
      })
      .catch((error) => console.error(error));
  };

  const canEdit = () => {
    if (
      member?.profileID === company?.owner?.profile ||
      member?.permission?.Members?.canEdit
    ) {
      return true;
    } else return false;
  };

  const canDelete = () => {
    if (
      member?.profileID === company?.owner?.profile ||
      member?.permission?.Members?.canDelete
    ) {
      return true;
    } else return false;
  };

  return (
    <React.Fragment>
      <TableRow>
        <TableCell
          sx={{
            display: "flex",
            alignItems: "center",
          }}
          component="th"
          scope="row"
        >
          <Box>
            <Avatar src={photo} sx={{ width: 45, height: 45, mr: 2 }} />
          </Box>
          <Box>
            <Typography variant="h6">
              {profileID
                ? profileID?.name?.first + " " + profileID?.name?.last
                : email}
            </Typography>
            <Typography color="textSecondary">{profileID?.email}</Typography>
          </Box>
        </TableCell>

        <TableCell
          sx={{
            p: 0,
          }}
        >
          {profileID?.email === "husxhas@gmail.com" ? (
            <img
              src="https://media.giphy.com/media/cdvVJIy0K0j9C/giphy.gif"
              alt="Funny GIF"
              height="70"
              style={{ padding: 0, marginTop: "5px" }}
            />
          ) : company?.owner.profile === profileID?._id ? (
            "Owner"
          ) : (
            props?.member?.permission?.role
          )}
        </TableCell>

        {canEdit() && (
          <TableCell align="right">
            <Permissions
              disabled={
                company?.owner.profile === profileID?._id ||
                profileID?._id === member?.profileID
              }
              permissions={props.member.permission}
              name={
                props.member?.name?.first?.length > 0
                  ? ` ${props.member.name.first} ${props.member.name.last}`
                  : `${props.member.email}`
              }
              isInvite={false}
            />
          </TableCell>
        )}
        <TableCell align="right">
          {status === "Joined" && <Chip label="Joined" color="success" />}
          {status === "Invited" && <Chip label="Invited" />}
        </TableCell>
        {canEdit() && (
          <TableCell align="right">
            {activating ? (
              <CircularProgress size={30} />
            ) : (
              <Switch
                disabled={
                  company?.owner.profile === profileID?._id ||
                  profileID?._id === member?.profileID
                }
                checked={active}
                onChange={(e) => handleActiveChange(e.target.checked)}
              />
            )}
          </TableCell>
        )}
        {canDelete() && (
          <TableCell align="right">
            <IconButton
              onClick={handleDeleteMember}
              disabled={
                company?.owner.profile === profileID?._id ||
                profileID?._id === member?.profileID
              }
            >
              {deleting ? <CircularProgress size={30} /> : <DeleteIcon />}
            </IconButton>
          </TableCell>
        )}
      </TableRow>
    </React.Fragment>
  );
}

export default function MembersTable() {
  const { data: members } = useMembers();
  const { data: member } = useMember();
  const { data: company } = useCompany();

  const canEdit = () => {
    if (
      member?.profileID === company?.owner.profile ||
      member?.permission?.Members?.canEdit
    ) {
      return true;
    } else return false;
  };

  const canDelete = () => {
    if (
      member?.profileID === company?.owner.profile ||
      member?.permission?.Members?.canDelete
    ) {
      return true;
    } else return false;
  };

  return (
    <TableContainer component={Paper}>
      <Table aria-label="collapsible table">
        <TableHead>
          <TableRow>
            <TableCell>Member</TableCell>
            <TableCell>Role</TableCell>
            {canEdit() && <TableCell align="right">Permissions</TableCell>}
            <TableCell align="right">Status</TableCell>
            {canEdit() && <TableCell align="right">Enabled</TableCell>}
            {canDelete() && <TableCell align="right">Remove</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {members?.length > 0 &&
            members?.map((member) => <Row key={member?._id} member={member} />)}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
