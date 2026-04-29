import {
  Autocomplete,
  Avatar,
  Box,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Tooltip,
} from "@mui/material";
import React, { useState, useEffect } from "react";
import { useCompany, useMember, useMembers } from "../../../Logic/queries";
import LoadingButton from "@mui/lab/LoadingButton";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";

export default function AssigneeChange({ assignment, project }) {
  const queryClient = useQueryClient();

  const { data: members } = useMembers();
  const { data: member } = useMember();
  const { data: company } = useCompany();

  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [newAssignee, setNewAssignee] = useState(false);
  const [canChange, setCanChange] = useState(false);
  const [filteredMembers, setFilteredMembers] = useState([]);

  useEffect(() => {
    let isOwner = member?.profileID === company?.owner?.profile;

    if (
      member?.permission?.isAdmin ||
      member?.permission?.isPMHead ||
      isOwner
    ) {
      setCanChange(true);
    } else setCanChange(false);
  }, [member, company]);

  useEffect(() => {
    if (members !== undefined && members.length > 0) {
      let membersList = members
        ?.map((member) => {
          return {
            label: `${member?.name?.first} ${member?.name?.last}`,
            _id: member?.profileID?._id,
            email: member?.email,
          };
        })
        .filter((member) => {
          return member?.email !== assignment?.assignee?.email;
        });

      setFilteredMembers(membersList);
    } else setFilteredMembers([]);
  }, [members, assignment]);

  const handleAssigneeChange = async () => {
    setIsLoading(true);
    let oldAssignee = assignment?.assignee?._id;
    let oldAssigneeEmail = assignment?.assignee?.email;
    let newAssignment = assignment;
    newAssignment.assignee = newAssignee;

    await axios.put("/api/assignments", newAssignment);

    let notification = (notifier, message) => {
      return {
        company: import.meta.env.VITE_LOCHERE_ID,
        message: message,
        createdAt: new Date().toISOString(),
        to: notifier,
        type: "Assignments",
        url: `/assignments/${assignment?._id}`,
        project: assignment?.project,
      };
    };

    await axios.post(
      "/api/notifications",
      notification(newAssignee, "You have a new assignment")
    );
    await axios.post(
      "/api/notifications",
      notification(oldAssignee, "Your assignment is removed")
    );

    let emailNotificationData = {
      subject: `Your assignment is removed`,
      receiver: oldAssigneeEmail,
      template: "generic",
      emailBody: `<p>Your assignment has been removed</p><p>Project: ${project.name}</p>`,
      url: `assignments/${assignment?._id}`,
    };

    await axios.post("/api/companies/notify_email", emailNotificationData);

    await queryClient.invalidateQueries(["assignment", assignment?._id]);
    await queryClient.invalidateQueries(["notifications"]);
    setIsLoading(false);
    setOpen(false);
  };

  if (Object.keys(assignment)?.length === 0) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 20,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!assignment.assignee) {
    return (
      <Box>
        <Avatar
          sx={{
            width: 40,
            height: 40,
          }}
        />
      </Box>
    );
  }

  return (
    <div>
      <Tooltip title={canChange ? "Change assignee" : ""}>
        <Avatar
          onClick={() => {
            canChange && setOpen(true);
          }}
          src={assignment?.assignee?.photo}
          sx={{
            width: 40,
            height: 40,
            ":hover": canChange
              ? {
                  cursor: "pointer",
                  border: "2px solid yellow",
                }
              : {},
          }}
        >
          {assignment?.assignee
            ? `${assignment?.assignee?.name?.first.charAt()}${assignment?.assignee?.name?.last.charAt()} `
            : ""}
        </Avatar>
      </Tooltip>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        sx={{ minHeight: 500 }}
      >
        <DialogTitle>Change assignee</DialogTitle>
        <DialogContent>
          <Autocomplete
            sx={{ mt: 1 }}
            disablePortal={false}
            options={filteredMembers}
            renderInput={(params) => (
              <TextField {...params} label="New assignee" />
            )}
            fullWidth
            onChange={(_, newValue) => {
              setNewAssignee(newValue._id);
            }}
          />
        </DialogContent>
        <DialogActions>
          <LoadingButton
            loading={isLoading}
            color="primary"
            variant="contained"
            sx={{ fontWeight: "bold", color: "white" }}
            onClick={() => handleAssigneeChange()}
          >
            Change
          </LoadingButton>
        </DialogActions>
      </Dialog>
    </div>
  );
}
