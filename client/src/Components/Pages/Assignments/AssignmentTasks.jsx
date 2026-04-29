import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import {
  Avatar,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import TranslateIcon from "@mui/icons-material/Translate";
import GradingIcon from "@mui/icons-material/Grading";
import XLIFFDialog from "./XLIFFDialog";
import DeliverFilesList from "./DeliverFilesList";
import useScreenWidth from "../../../utils/useScreenWidth";
import ProjectTaskFiles from "../Projects/ProjectTaskFiles";

function TaskCard({ assignment, targetLang, project, tasks, canEdit }) {
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const screenWidth = useScreenWidth();

  const [bodyWidth, setBodyWidth] = useState();
  const [showTargetFilesList, setShowTargetFilesList] = useState(false);
  const [task, setTask] = useState();

  useEffect(() => {
    if (screenWidth > 899) {
      setBodyWidth(screenWidth - 240);
    } else {
      setBodyWidth(screenWidth);
    }
  }, [screenWidth]);

  function getStatusStyle(status) {
    switch (status) {
      case "Created":
        return {
          backgroundColor: darkMode ? "grey" : "#b2b0af",
          color: "white",
        }; // light grey
      case "Requested":
        return {
          backgroundColor: "#c67e01",
          color: "white",
        }; // light green
      case "Pending":
        return {
          backgroundColor: "#ffc800",
          color: "white",
        }; // light green
      case "In Progress":
        return {
          backgroundColor: "#3dada6",
          color: "white",
        }; // blue
      case "Completed":
        return {
          backgroundColor: "#2b9671",
          color: "white",
        }; // dark green
      default:
        return {
          backgroundColor: "#000",
        }; // default color
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 1 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <Typography sx={{ display: "inline" }} variant="h6">
          <i>to</i> <b>{targetLang?.name}</b>
        </Typography>

        <Box>
          <XLIFFDialog
            task={tasks.filter((task) => task.service === "Translation")[0]}
            assignmentID={assignment._id}
            project={project}
          />
        </Box>
      </Box>

      <Paper variant="outlined" sx={{ mt: 2 }}>
        {tasks?.map((task, index) => (
          <Box key={index}>
            <Box
              key={index}
              display="flex"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                p: 2,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  mr: "auto",
                }}
              >
                {bodyWidth > 600 && (
                  <Avatar sx={{ mr: 2 }}>
                    {task?.service === "Translation" ? (
                      <TranslateIcon />
                    ) : (
                      <GradingIcon />
                    )}
                  </Avatar>
                )}
                {task?.service === "Translation" ? (
                  <Typography>
                    <span
                      style={{
                        color: "#60b6b2",
                        fontWeight: "bold",
                        marginRight: "4px",
                      }}
                    >
                      {task?.supported ? "AI" : "Human"}
                    </span>
                    Translation
                  </Typography>
                ) : (
                  <Typography>Revision</Typography>
                )}
              </Box>

              <Tooltip title="Status">
                <Chip
                  sx={getStatusStyle(task?.status?.name)}
                  label={task?.status?.name}
                />
              </Tooltip>

              {assignment.status !== "Created" && canEdit && (
                <Box sx={{ ml: 2 }}>
                  <DeliverFilesList
                    task={task}
                    project={project}
                    assignment={assignment}
                    smartcatDocuments={
                      project.Smartcat_project?.documents || []
                    }
                  />
                </Box>
              )}

              {task?.status?.name === "Completed" && (
                <Button
                  variant="outlined"
                  sx={{ ml: 1 }}
                  onClick={() => {
                    setShowTargetFilesList(true);
                    setTask(task);
                  }}
                >
                  Files
                </Button>
              )}
            </Box>
            <Divider />
          </Box>
        ))}
      </Paper>
      <Dialog
        open={showTargetFilesList}
        onClose={() => setShowTargetFilesList(false)}
        fullWidth
      >
        <DialogTitle>
          {`${task?.sourceLanguage?.name} > ${task?.targetLanguage?.name} (${task?.service})`}
        </DialogTitle>
        <DialogContent>
          <ProjectTaskFiles
            task={task}
            smartcatProject={project.Smartcat_project}
          />
        </DialogContent>
      </Dialog>
    </Paper>
  );
}

export default function AssignmentTasks({ canEdit, project, assignment }) {
  return (
    <Box sx={{ mt: 3 }}>
      <Typography sx={{ textWrap: "nowrap", mb: 1 }}>
        <i>from</i> <b>{project?.sourceLanguage?.name}</b>
      </Typography>
      {project.targetLanguages?.map((targetLang, index) => (
        <TaskCard
          assignment={assignment}
          key={index}
          targetLang={targetLang}
          project={project}
          tasks={project.tasks?.filter(
            (task) => task?.targetLanguage?._id === targetLang?._id
          )}
          canEdit={canEdit}
        />
      ))}
    </Box>
  );
}
