import React, { useState, useEffect } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import moment from "moment";
import { useNavigate, useParams } from "react-router-dom";
import AssignmentDetails from "./AssignmentDetails";
import { useCompany, useMember, useProfile } from "../../../Logic/queries";
import FilesList from "../../Kit/FilesList";
import AssignmentTasks from "./AssignmentTasks";
import useScreenWidth from "../../../utils/useScreenWidth";

export default function Assignment() {
  const params = useParams();
  const navigate = useNavigate();
  const screenWidth = useScreenWidth();

  const { data: profile } = useProfile();
  const { data: member, isLoading: isMemberLoading } = useMember();
  const { data: company, isLoading: isCompanyLoading } = useCompany();

  const [isAdmin, setIsAdmin] = useState(false);
  const [bodyWidth, setBodyWidth] = useState(false);
  const [canView, setCanView] = useState();
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    if (screenWidth > 899) {
      setBodyWidth(screenWidth - 240);
    } else {
      setBodyWidth(screenWidth);
    }
  }, [screenWidth]);

  useEffect(() => {
    if (
      member?.permission?.isAdmin ||
      company?.owner?.profile === profile?._id
    ) {
      return setIsAdmin(true);
    } else return setIsAdmin(false);
  }, [member, company, profile]);

  useEffect(() => {
    if (!isMemberLoading && !isCompanyLoading) {
      const canView = member?.permission?.Assignments?.canView !== "None";
      setCanView(canView);

      const canEdit =
        member?.permission?.Assignments?.canEdit ||
        company?.owner?.profile === profile?._id;
      setCanEdit(canEdit);
    }
  }, [member, company, profile, isCompanyLoading, isMemberLoading]);

  const {
    data: assignment,
    isLoading: isAssignmentLoading,
    isError: isAssignmentError,
  } = useQuery(
    ["assignment", params.assignmentID],
    async () =>
      await axios
        .post("/api/projects/assignment", { _id: params.assignmentID })
        .then((res) => res.data || {})
  );

  const {
    data: project,
    isLoading: isProjectLoading,
    isError: isProjectError,
  } = useQuery(
    ["assignment_project", params.assignmentID],
    async () =>
      await axios
        .post("/api/projects/find_project", { assignment: params.assignmentID })
        .then((res) => res.data || {})
  );

  const canAccept = () => {
    let isOwner = member?.profileID === company?.owner?.profile;

    if (
      member?.permission?.isAdmin ||
      member?.permission?.isPMHead ||
      isOwner
    ) {
      return true;
    } else if (canEdit && profile?.busy !== true) {
      return true;
    } else return false;
  };

  const handleAccept = async () => {
    if (window.confirm("Are you sure you want to accept this assignment?")) {
      let updatedAssignment = assignment;
      updatedAssignment.status = "Accepted";
      updatedAssignment.assignee = profile._id;
      await axios.put("/api/assignments", updatedAssignment);

      let companyID = profile.company._id;
      let updatedProfile = profile;
      updatedProfile.busy = true;
      delete updatedProfile.company;
      updatedProfile.company = companyID;
      await axios.put("/api/profiles", updatedProfile);
    }
  };

  if (
    isProjectLoading ||
    isAssignmentLoading ||
    isCompanyLoading ||
    isMemberLoading
  ) {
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

  if (company?._id !== import.meta.env.VITE_LOCHERE_ID || canView === false) {
    return navigate("/not_authorized");
  }

  if (isProjectError || isAssignmentError) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 20,
        }}
      >
        <Typography variant="h5">Error retrieving task assignment.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box
        sx={{
          display: bodyWidth > 800 ? "flex" : "block",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
            }}
          >
            <Typography variant="h4" fontWeight="bold">
              {project?.name}
            </Typography>
          </Box>
          <Typography>
            <i>assigned</i>&nbsp;
            <b>{moment(assignment.created).format("MMM Do YYYY, h:mm A")}</b>
          </Typography>
        </Box>

        <Box>
          {assignment.status === "Created" && canAccept() && (
            <Button
              sx={{
                fontWeight: "bold",
                color: "white",
                mt: bodyWidth < 800 && 2,
              }}
              variant="contained"
              onClick={handleAccept}
              fullWidth={bodyWidth < 800 && true}
            >
              Accept
            </Button>
          )}
        </Box>
      </Box>

      <AssignmentDetails
        assignment={assignment || {}}
        project={project || {}}
        isAdmin={isAdmin}
      />

      <Box sx={{ width: "100%", mt: 2 }}>
        <FilesList
          type="assignment"
          title="Source Files"
          files={project?.sourceFiles}
        />
      </Box>

      <AssignmentTasks
        canEdit={canEdit}
        project={project}
        assignment={assignment}
      />
    </Box>
  );
}
