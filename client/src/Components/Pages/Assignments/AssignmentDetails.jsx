import {
  Avatar,
  Box,
  CircularProgress,
  Divider,
  Link,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import React, { useState, useEffect } from "react";
import Timer from "./Timer";
import RoomServiceIcon from "@mui/icons-material/RoomService";
import WorkIcon from "@mui/icons-material/Work";
import HourglassBottomIcon from "@mui/icons-material/HourglassBottom";
import NumbersIcon from "@mui/icons-material/Numbers";
import RequestPageIcon from "@mui/icons-material/RequestPage";
import AlignHorizontalRightIcon from "@mui/icons-material/AlignHorizontalRight";
import AssigneeChange from "./AssigneeChange";
import { useQueryClient } from "@tanstack/react-query";
import ClientAssets from "./ClientAssets";

export default function AssignmentDetails({ assignment, project, isAdmin }) {
  const queryClient = useQueryClient();

  const [turnaroundTime, setTurnaroundTime] = useState(0);

  useEffect(() => {
    let sourceFilesLength = project?.sourceFiles?.length - 1;
    let sourceFilesEstimate = 0;

    if (sourceFilesLength > 0) {
      sourceFilesEstimate = 10 * sourceFilesLength;
    }

    let estimatedTurnaround = project?.deliveryTime + sourceFilesEstimate;

    setTurnaroundTime(estimatedTurnaround);
  }, [project]);

  const handleCopy = async (string) => {
    try {
      await navigator.clipboard.writeText(string);
    } catch (err) {
      console.error("Failed to copy: ", err);
    }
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

  return (
    <Box sx={{ width: "100%", mt: 3 }}>
      <Paper variant="outlined">
        <Box
          sx={{
            p: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Box sx={{ display: "flex" }}>
            <Typography sx={{ mr: 1 }}>Assignment details: </Typography>
            <Tooltip title="Copy assignment ID">
              <Box
                sx={{
                  ":hover": {
                    cursor: "copy",
                  },
                }}
                onClick={() => {
                  handleCopy(assignment?.shortID);

                  queryClient.setQueryData(["snackbar"], {
                    open: true,
                    msg: "Assignment ID copied to clipboard.",
                  });
                }}
              >
                {assignment?.shortID}
              </Box>
            </Tooltip>
          </Box>
          <Box>
            <Timer
              startDate={assignment?.created}
              deliveryTime={turnaroundTime}
              endDate={project?.AITRAcompleted || ""}
            />
          </Box>
        </Box>
        <Divider />

        <List
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(auto-fit, minmax(200px, 1fr))", // Responsive layout with minimum width
              sm: "repeat(auto-fit, minmax(250px, 1fr))", // Responsive layout with minimum width
              md: "repeat(auto-fit, minmax(250px, 1fr))", // Allow items to grow but limit max width
            },
            gap: 1, // Reduce spacing
            justifyContent: "center", // Center grid items if space is available
            whiteSpace: "nowrap",
          }}
        >
          {assignment?.invoice?.reference && (
            <ListItem>
              <ListItemAvatar>
                <Avatar>
                  <RoomServiceIcon />
                </Avatar>
              </ListItemAvatar>

              <ListItemText
                sx={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                primary={assignment?.invoice?.reference}
                secondary="Reference"
              />
            </ListItem>
          )}

          {isAdmin && (
            <ListItem>
              <ListItemAvatar>
                <Link
                  sx={{ color: "inherit" }}
                  href={`/clients/${assignment?.company._id}`}
                >
                  <Avatar sx={{ backgroundColor: "#3daba6" }}>
                    <WorkIcon />
                  </Avatar>
                </Link>
              </ListItemAvatar>

              <ListItemText
                sx={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                primary={assignment?.company?.name}
                secondary="Client"
              />
            </ListItem>
          )}

          <ListItem>
            <ListItemAvatar>
              <Avatar>
                <RoomServiceIcon />
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              primary={project?.service}
              secondary="Service"
            />
          </ListItem>

          {project?.subject?.name && (
            <ListItem>
              <ListItemAvatar>
                <Avatar>
                  <HourglassBottomIcon />
                </Avatar>
              </ListItemAvatar>

              <ListItemText
                sx={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                primary={project?.subject?.name}
                secondary="Subject"
              />
            </ListItem>
          )}

          <ListItem>
            <ListItemAvatar>
              <Avatar>
                <NumbersIcon />
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              primary={`${project?.volume}`}
              secondary="Word count"
            />
          </ListItem>

          {isAdmin && (
            <ListItem>
              <ListItemAvatar>
                <Avatar>
                  <RequestPageIcon />
                </Avatar>
              </ListItemAvatar>

              <ListItemText
                sx={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                primary={`${(0.01 * project?.volume).toFixed(2)} 
                USD`}
                secondary="Amount"
              />
            </ListItem>
          )}

          <ListItem>
            <ListItemAvatar>
              <ClientAssets
                tmxList={assignment.company.translationMemories}
                glossariesList={assignment.company.glossaries}
              />
            </ListItemAvatar>

            <ListItemText
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              primary={`${project?.fullAIAdaptation ? "Enabled" : "Disabled"}`}
              secondary="Full AI Adaptation"
            />
          </ListItem>

          {project?.status?.name === "Completed" && (
            <ListItem>
              <ListItemAvatar>
                <Avatar>
                  <AlignHorizontalRightIcon />
                </Avatar>
              </ListItemAvatar>

              <ListItemText
                sx={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                primary={`${
                  project?.requestedDTP ? "Requested" : "No Request"
                }`}
                secondary="DTP"
              />
            </ListItem>
          )}

          <ListItem>
            <ListItemAvatar>
              <AssigneeChange
                assignment={assignment || {}}
                project={project || {}}
              />
            </ListItemAvatar>

            <ListItemText
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              primary={
                assignment?.assignee
                  ? `${assignment?.assignee?.name?.first} ${assignment?.assignee?.name?.last}`
                  : "No assignee"
              }
              secondary="Assignee"
            />
          </ListItem>
        </List>
      </Paper>
    </Box>
  );
}
