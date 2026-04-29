import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import {
  Box,
  Alert,
  Snackbar,
  Typography,
  Skeleton,
  Button,
  Paper,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  Link,
  Chip,
  IconButton,
  Tooltip,
  TextField,
  CircularProgress,
  LinearProgress,
  styled,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import { useLocation, useParams } from "react-router-dom";
import ProjectTasks from "./ProjectTasks";
import FilesList from "../../Kit/FilesList";
import ProjectFilesUpload from "./ProjectFilesUpload";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCompany,
  useMember,
  useMembers,
  useProfile,
} from "../../../Logic/queries";
import NumbersIcon from "@mui/icons-material/Numbers";
import PaymentsIcon from "@mui/icons-material/Payments";
import useScreenWidth from "../../../utils/useScreenWidth";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import moment from "moment";
import Stopwatch from "./Stopwatch";
import { useNavigate } from "react-router-dom";
import CampaignIcon from "@mui/icons-material/Campaign";
import EditIcon from "@mui/icons-material/Edit";
import InstructionsHistory from "./InstructionsHistory";
import ActionButton from "./ActionButton";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import "./TranslateButton.css";
import LoadingButton from "@mui/lab/LoadingButton";

export default function ProjectPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const hash = location.hash;

  const params = useParams();
  const projectID = params.projectID;

  const screenWidth = useScreenWidth();
  const queryClient = useQueryClient();

  const { data: profile } = useProfile();
  const { data: company } = useCompany();
  const { data: member } = useMember();
  const { data: members } = useMembers();

  const [snackbar, setSnackbar] = useState({
    status: false,
    msg: "",
  });

  const [nonSupportedTasks, setNonSupportedTasks] = useState(false);
  const [pageWidth, setPageWidth] = useState(false);
  const [progress, setProgress] = useState(false);
  const [editInstructions, setEditInstructions] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [disableCancelButton, setDisableCancelButton] = useState(false);
  const [turnaroundTime, setTurnaroundTime] = useState(60);
  const [fullAIDialog, setFullAIDialog] = useState(false);
  const [tasksAITRA, settasksAITRA] = useState({
    aitra: false,
    completed: false,
  });

  const [AIexp, setAIexp] = useState(false);

  const {
    data: project,
    isLoading: projectLoading,
    isSuccess: projectSuccess,
    isError: projectError,
    refetch: refetchProjects,
  } = useQuery(
    ["project", projectID],
    async () =>
      await axios
        .post("/api/projects/find_project", { _id: projectID })
        .then((res) => {
          return res.data;
        })
  );

  const {
    data: tasks,
    refetch: refetchTasks,
    isSuccess: tasksFetched,
  } = useQuery(
    ["tasks", projectID],
    async () =>
      await axios
        .post("/api/tasks/find", { project: projectID })
        .then((res) => res.data)
  );

  useEffect(() => {
    if (projectLoading || projectError) {
      setDisableCancelButton(true);
    } else {
      setDisableCancelButton(false);
    }
  }, [projectLoading, projectError]);

  useEffect(() => {
    if (screenWidth > 899) {
      setPageWidth(screenWidth - 240);
    } else {
      setPageWidth(screenWidth);
    }
  }, [screenWidth, projectID]);

  useEffect(() => {
    if (projectSuccess && Object.keys(project).length) {
      setInstructions(project?.instructions);

      let sourceFilesLength = project.sourceFiles.length - 1;
      let sourceFilesEstimate = 0;

      if (sourceFilesLength > 0) {
        sourceFilesEstimate = 10 * sourceFilesLength;
      }

      const baseDelivery = Number.isFinite(project.deliveryTime)
        ? project.deliveryTime
        : 60;
      let estimatedTurnaround = baseDelivery + sourceFilesEstimate;

      setTurnaroundTime(estimatedTurnaround);

      let supportedTasks = [];
      let nonSupportedTasks = [];

      project?.tasks?.map((task) => {
        if (task.service === "Translation" && task.supported) {
          return supportedTasks.push(task);
        }

        if (task.service === "Translation" && !task.supported) {
          return nonSupportedTasks.push(task);
        }

        return null;
      });

      let nonCompletedAITRA = supportedTasks.filter(
        (t) => t.status.name !== "Completed"
      );

      if (supportedTasks.length > 0) {
        settasksAITRA({
          aitra: supportedTasks.length > 0,
          completed: nonCompletedAITRA.length === 0,
        });
      }
      if (nonSupportedTasks.length > 0) {
        setNonSupportedTasks(true);
      }
    }
  }, [project, projectSuccess]);

  const calculateProjectRate = () => {
    const getAdjustedRate = (baseRate) => {
      return project.fullAIAdaptation ? baseRate + 0.005 : baseRate;
    };

    let supportedTasks = project.tasks.filter((task) => task.supported);

    const baseRate = project.service === "AITRA" ? 0.01 : 0.03;
    const calculatedRate =
      project?.volume * getAdjustedRate(baseRate) * supportedTasks.length;

    return (
      project.service === "AITRA" ? calculatedRate : calculatedRate / 2
    ).toFixed(2);
  };

  const handleAITranslate = async () => {
    if (!window.confirm("Proceed with AI translation?")) return;
    setAIexp(true);
    try {
      const res = await axios.post(`/api/projects/translate_ai`, {
        projectId: project._id,
      });
      console.log("AI EXP", res.status, res.data);
      if (res.status === 200) {
        queryClient.invalidateQueries(["project", projectID]);
        queryClient.invalidateQueries(["tasks", projectID]);
      }
    } catch (err) {
      console.error("AI EXP error:", err.response?.data || err.message);
      alert("AI translation failed: " + (err.response?.data?.error || err.message));
    } finally {
      setAIexp(false);
    }
  };

  const handleTranslate = async () => {
    if (project?.fullAIAdaptation) {
      if (
        company.translationMemories.length === 0 &&
        company.glossaries.length === 0
      ) {
        return setFullAIDialog(true);
      }
    }

    let targetLangs = project?.targetLanguages?.map((lang, index) => {
      return lang.name;
    });

    let pmHead = () => {
      let emailPM;

      members.map((member) => {
        if (member?.permission?.isPMHead) {
          emailPM = member?.email;
        }
        return null;
      });
      return emailPM;
    };

    if (window.confirm("Proceed with AI translation?")) {
      const request = {
        company: company._id,
        companyName: company.name,
        companyEmail: company.email,
        created: new Date().toISOString(),
        status: "Created",
        instructions: project?.instructions,
        project: projectID,
        owner: profile,
        service: project?.service,
        source: project?.sourceLanguage,
        target: project?.targetLanguages,
        volume: project?.volume,
        name: project?.name,
        targetString: String(targetLangs),
        cost: calculateProjectRate(),
        pmHead: pmHead() || null,
        fullAIAdaptation: project?.fullAIAdaptation,
      };

      let response = await axios
        .post("/api/tasks/new_request", request)
        .catch((response) => alert(response.message));

      if (response.status === 200) {
        console.log("request sent");
        queryClient.invalidateQueries(["project", projectID]);
        queryClient.invalidateQueries(["tasks", projectID]);
      }
    }
  };

  const handleDTPRequest = async () => {
    if (
      window.confirm(
        "Do you want to send a request to Mother_Company's team for DTP qutation."
      )
    ) {
      let results = await axios.post("/api/projects/request_dtp", {
        projectId: project._id,
        projectNname: project.name,
        assignmentId: project.assignment._id,
        companyName: company.name,
      });

      if (results.status === 200) {
        return queryClient.invalidateQueries(["project", project._id]);
      }
    }
  };

  const handleUpdateInstructions = async () => {
    let updatedProject = project;

    updatedProject?.history?.instructions.push({
      text: instructions,
      added: new Date().toISOString(),
    });

    updatedProject.instructions = instructions;

    try {
      let response = await axios.put("/api/projects", updatedProject);

      if (response.status === 200) {
        queryClient.invalidateQueries(["project", project._id]);
        setEditInstructions(false);
        setSnackbar({
          status: true,
          msg: "Instructions updated",
          severity: "success",
        });

        if (project?.assignment?.assignee) {
          await axios.post("/api/users/notify", {
            company: import.meta.env.VITE_LOCHERE_ID,
            message: "Assignment instructions have been updated.",
            createdAt: new Date().toISOString(),
            to: project.assignment.assignee,
            type: "Assignments",
            url: `/assignments/${project.assignment._id}`,
            project: project._id,
          });

          await axios.post("/api/users/notify_email", {
            subject: "Assignment Instructions have been updated",
            profileId: project.assignment.assignee,
            template: "generic",
            emailBody: `<p>Project "${project.name}" has updated instructions.</p><br /><br /><b>Updated instructions:</b><p>${instructions}</p>`,
            url: `assignments/${project.assignment._id}`,
          });
        }
      }
    } catch (error) {
      console.log(error);
      setSnackbar({
        status: true,
        msg: "Error updating instructions",
        severity: "error",
      });
    }
  };

  const handleCancelletion = async () => {
    if (window.confirm(`Are you sure you want to cancel: "${project.name}"?`)) {
      axios
        .put("/api/projects", {
          _id: project._id,
          archived: true,
          status: { name: "Deleted", _id: "Deleted" },
        })
        .then(async (res) => {
          if (res.status === 200) {
            project.tasks.map(async (task) => {
              await axios.put("/api/tasks", {
                _id: task._id,
                status: { name: "Cancelled", _id: "Cancelled" },
              });
            });

            if (project.assignment?._id) {
              await axios.put("/api/assignments", {
                _id: project.assignment._id,
                status: { name: "Cancelled", _id: "Cancelled" },
              });
            }

            if (project.assignment?.assignee) {
              project.tasks.map(async (task) => {
                await axios.put("/api/tasks", {
                  _id: task._id,
                  status: { name: "Cancelled", _id: "Cancelled" },
                });
              });

              await axios.post("/api/users/notify", {
                company: import.meta.env.VITE_LOCHERE_ID,
                message: "Assignment has been cancelled.",
                createdAt: new Date().toISOString(),
                to: project.assignment.assignee,
                type: "Assignments",
                url: `/assignments/${project.assignment._id}`,
                project: project._id,
              });

              await axios.post("/api/users/notify_email", {
                subject: "Assignment Has Been Cancelled",
                profileId: project.assignment.assignee,
                template: "generic",
                emailBody: `<p>Assignent for project "${project.name}" has been cancelled.</p>`,
                url: `assignments/${project.assignment._id}`,
              });
            }

            navigate("/projects");
          }
        });
    }
  };

  if (member?.permission?.Projects?.canView === "None") {
    return navigate("/not_authorized");
  }

  if (
    member?.permission?.Projects?.canView === "Owned" &&
    project.owner.email !== profile.email
  ) {
    return navigate("/not_authorized");
  }

  if (projectLoading || Object.keys(project).length === 0) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  const PulsingButton = styled(Button)(() => ({
    animation: "pulse 1.5s infinite", // Adjust duration as needed
    "@keyframes pulse": {
      "0%": {
        transform: "scale(1)",
        boxShadow: "0 0 0 0 rgba(0, 123, 255, 0.7)", // Adjust color to match button
      },
      "70%": {
        transform: "scale(1.1)",
        boxShadow: "0 0 0 10px rgba(0, 123, 255, 0)", // Adjust color and spread
      },
      "100%": {
        transform: "scale(1)",
        boxShadow: "0 0 0 0 rgba(0, 123, 255, 0)",
      },
    },
  }));

  const projectDetails = (
    <Paper
      variant="outlined"
      sx={{
        mr: { md: 2 },
        width: "100%",
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <List
          sx={{
            display: "flex",
            textWrap: "nowrap",
            p: 0,
          }}
        >
          <ListItem>
            <ListItemAvatar sx={{ display: pageWidth < 800 && "none" }}>
              <Avatar>
                <NumbersIcon />
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              primary={
                <Typography fontWeight="bold">{project?.volume}</Typography>
              }
              secondary="Word count"
            />
          </ListItem>
          <ListItem
            sx={{
              pl: pageWidth > 620 ? 2 : 0,
            }}
          >
            <ListItemAvatar sx={{ display: pageWidth < 800 && "none" }}>
              <Avatar>
                <PaymentsIcon />
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              primary={
                <Typography fontWeight="bold">
                  {tasksAITRA.aitra
                    ? `${calculateProjectRate()}`
                    : `${
                        project.status.name === "In Progress"
                          ? "Under"
                          : "Pending"
                      } Review`}
                </Typography>
              }
              secondary={
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Typography
                    sx={{
                      p: 0,
                      m: 0,
                      lineHeight: 1.3,
                    }}
                    variant="subtitle2"
                  >
                    Cost
                  </Typography>
                  {tasksAITRA.aitra && nonSupportedTasks && (
                    <Tooltip title="Cost of AI supported pairs">
                      <IconButton
                        sx={{
                          width: 3,
                          height: 3,
                          ml: 1,
                          ":hover": {
                            cursor: "help",
                          },
                        }}
                      >
                        <HelpOutlineIcon
                          sx={{
                            fontSize: 20,
                            color: "text.secondary",
                          }}
                        />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              }
            />
          </ListItem>
          <ListItem
            sx={{
              display: pageWidth < 500 && "none",
              pl: pageWidth > 620 ? 2 : 0,
            }}
          >
            <ListItemAvatar sx={{ display: pageWidth < 800 && "none" }}>
              <Avatar>
                <AutoAwesomeIcon />
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              primary={
                project?.service === "AITRA" ? (
                  <Typography fontWeight="bold">
                    <span
                      style={{
                        color: "#60b6b2",
                        fontWeight: "bold",
                      }}
                    >
                      AI
                    </span>
                    TRA
                  </Typography>
                ) : (
                  <Typography fontWeight="bold">
                    <span
                      style={{
                        color: "#60b6b2",
                        fontWeight: "bold",
                      }}
                    >
                      AI
                    </span>
                    TRE
                  </Typography>
                )
              }
              secondary="Service"
            />
          </ListItem>

          {project?.fullAIAdaptation && (
            <ListItem
              sx={{
                pl: pageWidth > 620 ? 2 : 0,
              }}
            >
              <ListItemAvatar sx={{ display: pageWidth < 800 && "none" }}>
                <Avatar>
                  <CampaignIcon />
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <Typography sx={{ fontWeight: "bold" }}>
                    {project?.fullAIAdaptation ? "Enabled" : "Disabled"}
                  </Typography>
                }
                secondary="Full AI Adaptation"
              />
            </ListItem>
          )}
        </List>

        {["In Progress", "Completed"].includes(project.status.name) && (
          <Box sx={{ mr: 2, ml: "auto" }}>
            <Stopwatch
              startDate={project?.assignment?.created || project?.created}
              updateProgress={(progress) => setProgress(progress)}
              deliveryTime={turnaroundTime || 1}
              endDate={project?.AITRAcompleted || project?.completed || ""}
            />
          </Box>
        )}

        {["Created", "Deleted"].includes(project.status.name) && (
          <Box
            sx={{
              textAlign: "right",
              ml: "auto",
              mr: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "end" }}>
              <Typography
                sx={{
                  lineHeight: 1,
                  fontWeight: "bold",
                  fontSize: 27,
                }}
              >
                {turnaroundTime}
              </Typography>
              <Typography
                sx={{
                  color: "text.secondary",
                  lineHeight: 1,
                  ml: 0.5,
                }}
              >
                /min
              </Typography>
            </Box>
            <Typography sx={{ lineHeight: 1 }} variant="subtitle2">
              Turnaround time
            </Typography>
          </Box>
        )}

        {["Created"].includes(project.status.name) && (
          <Box
            sx={{
              display: pageWidth < 550 && "none",
            }}
          >
            <LoadingButton
              onClick={handleAITranslate}
              sx={{ fontWeight: "bold", mr: 2, color: "white" }}
              variant="contained"
              loading={AIexp}
            >
              Translate
            </LoadingButton>
          </Box>
        )}
      </Box>

      {tasksAITRA.aitra &&
        ["In Progress", "Completed"].includes(project.status.name) && (
          <Box
            sx={{
              width: "100%",
              flexShrink: 0,
              display: "flex",
              alignItems: "end",
            }}
          >
            <LinearProgress
              variant="determinate"
              value={tasksAITRA.completed ? 100 : progress}
              sx={{ width: "100%" }}
            />
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                ml: 0.5,
                lineHeight: 0.7,
              }}
            >
              {`${Math.round(tasksAITRA.completed ? 100 : progress)}%`}
            </Typography>
          </Box>
        )}
    </Paper>
  );

  const ProjectDetailsLoading = () => {
    const requestMadeRef = useRef(false);

    function getTotalWordCount(projectData) {
      if (!projectData || !projectData.documents) {
        return 0;
      }
      const uniqueFilenames = new Set();
      let totalWordCount = 0;
      for (const document of projectData.documents) {
        if (!uniqueFilenames.has(document.filename)) {
          uniqueFilenames.add(document.filename);
          totalWordCount += document.wordsCount;
        }
      }
      return totalWordCount;
    }

    // Estimate word count locally from file sizes when Smartcat is unavailable
    const estimateWordCountFromFiles = () => {
      if (!project?.sourceFiles?.length) return 1;
      const totalBytes = project.sourceFiles.reduce(
        (sum, f) => sum + (f?.size || 0),
        0
      );
      // Rough estimate: ~1 word per 6 bytes
      return Math.max(1, Math.round(totalBytes / 6));
    };

    const getProjectDetails = () => {
      return new Promise(async (resolve, reject) => {
        // No Smartcat project yet — skip polling
        if (!project?.Smartcat_project?.id) {
          return resolve(null);
        }

        const maxRetries = 10;
        const baseDelay = 3000;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
          try {
            let results = await axios.get(
              `/api/smartcat/project_details?projectId=${project.Smartcat_project.id}`
            );
            if (results.status === 200) {
              return resolve(results.data);
            }
          } catch (error) {
            if (attempt === maxRetries - 1) {
              return reject(
                new Error("Failed to get project details after maximum retries")
              );
            }
            const delay = baseDelay * Math.pow(2, attempt);
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
        }
      });
    };

    const updateProjectAndTasks = async (smartCatProjectData) => {
      try {
        let wordcount = getTotalWordCount(smartCatProjectData);

        await axios.put("/api/projects", {
          _id: project._id,
          volume: wordcount,
          Smartcat_project: smartCatProjectData,
        });

        const updatePromises = project.tasks.map(async (task) => {
          await axios.put("/api/tasks", {
            _id: task._id,
            wordcount: wordcount,
          });
        });

        await Promise.all(updatePromises);
        await queryClient.invalidateQueries(["project", project?._id]);
      } catch (error) {
        throw error;
      }
    };

    useEffect(() => {
      if (project && !project.volume && !requestMadeRef.current) {
        requestMadeRef.current = true;
        getProjectDetails()
          .then((resultsData) => updateProjectAndTasks(resultsData))
          .catch((error) => {
            console.error("Error in project details flow:", error);
            requestMadeRef.current = false;
          });
      }
    }, [project]);

    return (
      <Paper
        variant="outlined"
        sx={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          p: 2,
          height: "70px",
        }}
      >
        <CircularProgress color="inherit" size={20} sx={{ mr: 2 }} />
        <Typography>Analyzing source files...</Typography>
      </Paper>
    );
  };

  return (
    <div>
      <Box
        mb="16px"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          {projectLoading ? (
            <Skeleton
              animation="wave"
              variant="text"
              width={330}
              height={60}
              sx={{ fontWeight: "34px" }}
            />
          ) : (
            <Typography variant="h4" fontWeight="bold">
              {project?.name}
            </Typography>
          )}

          {projectLoading ? (
            <Skeleton animation="wave" variant="text" width={230} height={40} />
          ) : (
            <Box sx={{ display: "flex", mt: 0.5 }}>
              <Typography>
                <i>created</i>&nbsp;
                <b>{moment(project?.created).format("MMM Do YYYY, h:mm A")}</b>
              </Typography>
            </Box>
          )}
        </Box>
        <Box display="flex">
          {["Created", "In Progress"].includes(project?.status?.name) &&
            !tasksAITRA.completed && (
              <Button
                variant="outlined"
                disabled={disableCancelButton}
                sx={{ ml: "auto", fontWeight: "bold" }}
                color="warning"
                onClick={() => handleCancelletion()}
              >
                Cancel
              </Button>
            )}

          {["Deleted"].includes(project?.status?.name) && (
            <ActionButton project={project} />
          )}
        </Box>
      </Box>

      {project?.status?.name === "Completed" && (
        <Paper
          variant="outlined"
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            p: 2,
          }}
        >
          <Box>
            <Typography>
              DTP with{" "}
              <Link href="https://www.google.com" target="_blank" rel="noopener">
                Mother_Company
              </Link>
            </Typography>
            <Typography sx={{ color: "text.secondary" }} variant="subtitle2">
              Get a DTP quotation for this project.
            </Typography>
          </Box>
          {project?.requestedDTP !== true ? (
            <PulsingButton
              variant="contained"
              onClick={() => handleDTPRequest()}
              sx={{ color: "white" }}
            >
              Request
            </PulsingButton>
          ) : (
            <Chip label="Requested" />
          )}
        </Paper>
      )}

      {project?.sourceFiles?.length === 0 ? (
        <Box mt={6}>
          <ProjectFilesUpload
            profileId={profile?._id}
            projectId={project?._id}
            isUploading={(status) => {
              setDisableCancelButton(status);
            }}
            project={project}
            update={() => {
              refetchProjects();
              refetchTasks();
            }}
          />
        </Box>
      ) : (
        <div>
          <Box sx={{ mt: 2 }}>
            {projectLoading ? (
              <Skeleton animation="wave" height={100} />
            ) : (
              <Box
                sx={{
                  width: "100%",
                }}
              >
                {project.volume ? projectDetails : <ProjectDetailsLoading />}
                {pageWidth < 550 &&
                  ["Created"].includes(project.status.name) && (
                    <LoadingButton
                      sx={{ fontWeight: "bold", color: "white", mt: 2 }}
                      variant="contained"
                      onClick={handleAITranslate}
                      loading={AIexp}
                      fullWidth
                    >
                      Translate
                    </LoadingButton>
                  )}

                <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Typography
                        sx={{
                          fontWeight: "bold",
                          color: "tomato",
                        }}
                      >
                        Instructions
                      </Typography>
                    </Box>

                    <Box sx={{ display: "flex" }}>
                      {project.history.instructions.length > 0 && (
                        <InstructionsHistory
                          history={Array.from(
                            project?.history?.instructions
                          ).reverse()}
                        >
                          <Button>History</Button>
                        </InstructionsHistory>
                      )}

                      {!editInstructions && (
                        <Tooltip title="Edit Instructions" sx={{ ml: 2 }}>
                          <IconButton
                            size="small"
                            onClick={() => setEditInstructions(true)}
                            disabled={project.status.name === "Completed"}
                          >
                            <EditIcon />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                  </Box>
                  {editInstructions ? (
                    <Box>
                      <TextField
                        variant="outlined"
                        multiline
                        onChange={(e) => setInstructions(e.target.value)}
                        value={instructions}
                        fullWidth
                        sx={{ mt: 1 }}
                      />
                      <Box sx={{ display: "flex", mt: 1 }}>
                        <Button
                          variant="contained"
                          size="small"
                          onClick={() => handleUpdateInstructions()}
                          disabled={
                            JSON.stringify(project?.instructions) ===
                            JSON.stringify(instructions)
                          }
                        >
                          Save
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => setEditInstructions(false)}
                          sx={{ ml: 1 }}
                        >
                          Cancel
                        </Button>
                      </Box>
                    </Box>
                  ) : (
                    <Typography sx={{ whiteSpace: "break-spaces" }}>
                      {project?.instructions}
                    </Typography>
                  )}
                </Paper>

                <Box sx={{ width: "100%", mt: 2 }}>
                  <FilesList
                    type="project"
                    title="Source Files"
                    projectId={project?._id}
                    files={project?.sourceFiles}
                    update={() => {
                      refetchProjects();
                      refetchTasks();
                    }}
                    project={project}
                    secondaryAction={
                      <Box>
                        <Typography sx={{ color: "text.secondary" }}>
                          {project?.subject?.name}
                        </Typography>
                      </Box>
                    }
                  />
                </Box>
              </Box>
            )}
          </Box>

          {/* <Typography variant="h6" sx={{ textWrap: "nowrap", mt: 3 }}>
            <b>{project?.sourceLanguage?.name}</b>
          </Typography> */}

          {projectSuccess && tasksFetched && (
            <ProjectTasks
              tasks={tasks}
              project={project}
              refetch={() => {
                refetchProjects();
                refetchTasks();
              }}
            />
          )}
        </div>
      )}

      <Snackbar
        open={snackbar.status}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ status: false, msg: "" })}
      >
        <Alert
          severity={snackbar.severity}
          variant="filled"
          onClose={() => setSnackbar({ status: false, msg: "" })}
        >
          {snackbar.msg}
        </Alert>
      </Snackbar>

      <Dialog
        open={fullAIDialog}
        onClose={() => setFullAIDialog(false)}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">
          No translation memories or glossaries found
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Please add translation memories or glossaries from{" "}
            <Link href="/company" target="_blank" rel="noopener">
              the company page
            </Link>{" "}
            to use the full{" "}
            <span
              style={{
                color: "#60b6b2",
                fontWeight: "bold",
              }}
            >
              AI
            </span>{" "}
            Adaptation feature.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFullAIDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
