import * as React from "react";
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
  IconButton,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import { useCompany } from "../../../Logic/queries";
import TranslateIcon from "@mui/icons-material/Translate";
import GradingIcon from "@mui/icons-material/Grading";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import ProjectTaskFiles from "./ProjectTaskFiles";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";

function TaskCard(props) {
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const { targetLang } = props;

  const [tasks, setTasks] = React.useState(props.tasks);
  const [showTargetFilesList, setShowTargetFilesList] = React.useState();
  const [task, setTask] = React.useState();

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
      case "Cancelled":
        return {
          backgroundColor: "black",
          color: "white",
        }; // dark green
      default:
        return {
          backgroundColor: "#000",
        }; // default color
    }
  }

  React.useEffect(() => {
    setTasks(props.tasks);
  }, [props.tasks]);

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 1 }}>
      <Box sx={{ display: "flex", alignItems: "center" }}>
        <Typography variant="h6" fontWeight="bold" sx={{ ml: 1 }}>
          {tasks[0]?.sourceLanguage?.name}
        </Typography>
        <KeyboardArrowRightIcon sx={{ color: "text.secondary", mx: 1 }} />
        <Typography variant="h6" fontWeight="bold">
          {targetLang?.name}
        </Typography>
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
                <Avatar sx={{ mr: 2 }}>
                  {task?.service === "Translation" ? (
                    <TranslateIcon />
                  ) : (
                    <GradingIcon />
                  )}
                </Avatar>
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

              {task?.status?.name === "Completed" && (
                <Tooltip title="Target Files">
                  <Button
                    sx={{ mr: 2 }}
                    onClick={() => {
                      setShowTargetFilesList(true);
                      // setTargetFiles(task.targetFiles);
                      setTask(task);
                    }}
                    startIcon={<InsertDriveFileIcon />}
                    variant="contained"
                    color="secondary"
                  >
                    Target Files
                  </Button>
                </Tooltip>
              )}

              <Tooltip title="Status">
                <Chip
                  sx={getStatusStyle(task?.status?.name)}
                  label={task?.status?.name}
                />
              </Tooltip>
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
            smartcatProject={props.project.Smartcat_project}
          />
        </DialogContent>
      </Dialog>
    </Paper>
  );
}

export default function ProjectTasks(props) {
  const [project, setProject] = React.useState({});
  const [tasks, setTasks] = React.useState(props.tasks);
  const [targetLangs, setTargetLangs] = React.useState([]);

  const { data: company } = useCompany();

  let isMother_Company = company?._id === import.meta.env.VITE_LOCHERE_ID;

  React.useEffect(() => {
    if (props.tasks?.length > 0) {
      setTasks(props.tasks);
    }

    if (Object.keys(props.project).length > 0) {
      setProject(props.project);

      if (isMother_Company && props.project.withMother_Company) {
        let filteredTargetLangs = [];

        props.project.targetLanguages.map((lang) => {
          let withMother_Company = tasks.filter((task) => {
            return (
              task.targetLanguage?._id === lang?._id &&
              task.assignedToMother_Company === true
            );
          });
          console.log("withMother_Company", withMother_Company);
          if (withMother_Company.length) {
            filteredTargetLangs.push(lang);
          }
          return null;
        });
        console.log("targetLangs", filteredTargetLangs);
        setTargetLangs(filteredTargetLangs);
      } else setTargetLangs(props.project.targetLanguages);
    }
  }, [props.tasks, props.targetLanguages, isMother_Company, props.project, tasks]);

  return (
    <Box sx={{ mt: 2 }}>
      {targetLangs?.map((targetLang, index) => (
        <TaskCard
          assignment={props.assignment}
          targetLangsLength={targetLangs?.length}
          key={index}
          targetLang={targetLang}
          project={project}
          tasks={tasks?.filter(
            (task) => task?.targetLanguage?._id === targetLang?._id
          )}
        />
      ))}
    </Box>
  );
}
