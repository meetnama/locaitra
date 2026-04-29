import React, { useState, useEffect } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  TextField,
  Box,
  DialogActions,
  Tabs,
  Tab,
  Autocomplete,
  Paper,
  Typography,
  Alert,
  Link,
  Checkbox,
  Collapse,
  Avatar,
} from "@mui/material";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import LoadingButton from "@mui/lab/LoadingButton";
import PropTypes from "prop-types";

import {
  useProfile,
  useCompany,
  useGlobalValues,
  useMember,
  useW3CLanguages,
  useW3CSupportedLangs,
} from "./../../../Logic/queries";
import { useQueryClient } from "@tanstack/react-query";
import Services from "./Services";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import InstructionsHistory from "./InstructionsHistory";

function CustomTabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
}

CustomTabPanel.propTypes = {
  children: PropTypes.node,
  index: PropTypes.number.isRequired,
  value: PropTypes.number.isRequired,
};

export default function Project(props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: profile } = useProfile();
  const { data: company } = useCompany();
  const { data: w3c_languages } = useW3CLanguages();
  const { data: w3c_ai_languages } = useW3CSupportedLangs();
  const { data: globalValues } = useGlobalValues();
  const { data: member } = useMember();

  let canDelete =
    member?.permission?.Projects?.canDelete ||
    company?.owner?.profile === profile?._id;

  let canEdit =
    member?.permission?.Projects?.canEdit ||
    company?.owner?.profile === profile?._id;

  const initProject = {
    owner: {
      _id: profile?._id,
      name: profile?.name,
    },
    company: company?._id,
    service: "",
    sourceLanguage: { name: "English", _id: "en" },
    targetLanguages: [],
  };

  const [open, setOpen] = useState(false);
  const [project, setProject] = useState(initProject);
  const [isNew, setIsNew] = useState(false);
  const [disableCreate, setDisableCreate] = useState(true);
  const [isSubmitLoading, setIsSubmitLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState();
  const [disableEdit, setDisableEdit] = useState(false);
  const [disableSave, setDisableSave] = useState(false);
  const [nonSupported, setNonSupported] = useState([]);
  const [supported, setSupported] = useState([]);
  const [deliveryTime, setDeliveryTime] = useState(60);
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!isNew && project.targetLanguages.length > 0) {
      if (JSON.stringify(project) !== JSON.stringify(props.project)) {
        setDisableSave(false);
      } else setDisableSave(true);
    }
  }, [props.project, project, isNew]);

  useEffect(() => {
    let estimateTime = 60;

    if (supported.length > 0) {
      estimateTime = 30 * supported.length + 30;
    } else {
      estimateTime = 60;
    }

    if (project.fullAIAdaptation) {
      estimateTime += 30;
    }

    setDeliveryTime(estimateTime);
  }, [supported, project.fullAIAdaptation]);

  useEffect(() => {
    if (
      project?.status?.name === "Created" ||
      project?.status?.name === "In Progress"
    ) {
      if (project.archived) {
        setFilterStatus("archived");
      } else setFilterStatus("projects");
    }
    if (project?.status?.name === "Completed") {
      setFilterStatus("completed");
    }
    if (
      project?.status?.name === "In Progress" ||
      project?.status?.name === "Completed"
    ) {
      setDisableEdit(true);
    } else setDisableEdit(false);

    // if (project?.instructions !== props.project?.instructions) {
    //   setDisableEdit(false);
    // }
  }, [project]);

  useEffect(() => {
    if (
      project.name &&
      project.sourceLanguage?._id &&
      project.targetLanguages?.length > 0
    ) {
      setDisableCreate(false);
    } else {
      setDisableCreate(true);
    }
  }, [project]);

  useEffect(() => {
    if (props.project) {
      setProject(props.project);
    }

    if (props.isNew) {
      setIsNew(true);
    }
  }, [props.project, props.isNew, open, globalValues]);

  useEffect(() => {
    if (w3c_ai_languages?.length > 0) {
      function isObjectInArray(obj, array, comparisonProps) {
        return array.some((arrObj) =>
          comparisonProps.every((prop) => obj[prop] === arrObj[prop])
        );
      }
      if (project?.sourceLanguage !== null) {
        const selectedLangs = new Set([
          project.sourceLanguage,
          ...project.targetLanguages,
        ]);

        function getNonMatchingObjects(array1, array2, comparisonProps) {
          return array2.filter(
            (obj2) => !isObjectInArray(obj2, array1, comparisonProps)
          );
        }

        const nonMatchingObjects = getNonMatchingObjects(
          w3c_ai_languages,
          [...selectedLangs],
          ["_id", "name"]
        );

        setNonSupported(nonMatchingObjects);
      }

      function getMatchingObjects(array1, array2, comparisonProps) {
        return array2.filter((obj2) =>
          isObjectInArray(obj2, array1, comparisonProps)
        );
      }

      const matchingObjects = getMatchingObjects(
        w3c_ai_languages,
        project.targetLanguages,
        ["_id", "name"]
      );

      setSupported(matchingObjects);
    }
  }, [project, w3c_ai_languages]);

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };

  const handleClose = () => {
    setProject(initProject);
    setOpen(false);
  };

  const handleProjectAdd = async () => {
    setIsSubmitLoading(true);
    project["company"] = company?._id;
    project["deliveryTime"] = deliveryTime;
    project["nonSupported"] = nonSupported.map((lang) => lang._id);
    project["created"] = new Date().toISOString();

    await axios
      .post("/api/projects/add", {
        project: project,
      })
      .then((res) => {
        if (res.status === 200) {
          setIsSubmitLoading(false);
          queryClient.invalidateQueries([
            "projects",
            filterStatus,
            company?._id,
          ]);
          setProject(initProject);
          setOpen(false);
          navigate(`/project/${res.data?._id}`);
        }
      });
  };

  const handleProjectEdit = async () => {
    setIsSubmitLoading(true);
    project["company"] = company?._id;
    project["dateNow"] = new Date().toISOString();
    delete project.tasks;

    if (
      JSON.stringify(props.project?.instructions) !==
      JSON.stringify(project?.instructions)
    ) {
      alert("New instructions");
    }

    await axios.put("/api/projects/", project).then(async (res) => {
      if (res.status === 200) {
        setIsSubmitLoading(false);
        console.log(
          "projects, filterStatus, company?._id",
          `["projects", ${filterStatus}, ${company?._id}]`
        );
        await queryClient.invalidateQueries([
          "projects",
          filterStatus,
          company?._id,
        ]);
        await queryClient.invalidateQueries(["project", project?._id]);
        // setProject(initProject);
        // setOpen(false);
      }
    });
  };

  const handleArchive = () => {
    if (window.confirm(`Are you sure you want to delete "${project.name}"?`)) {
      axios
        .post("/api/projects/archive", {
          projectID: project._id,
          archiveStatus: true,
        })
        .then(async (res) => {
          if (res.status === 200) {
            queryClient.invalidateQueries([
              "projects",
              "projects",
              company._id,
            ]);
            setProject(initProject);
            setOpen(false);
            navigate("/projects");
          }
        });
    }
  };

  const handleUnarchive = () => {
    if (window.confirm(`This will make ${project.name} active again.`)) {
      axios
        .post("/api/projects/archive", {
          projectID: project._id,
          archiveStatus: false,
        })
        .then(async (res) => {
          if (res.status === 200) {
            queryClient.invalidateQueries([
              "projects",
              "projects",
              company._id,
            ]);
            queryClient.invalidateQueries([
              "projects",
              "archived",
              company._id,
            ]);
            setProject(initProject);
            setOpen(false);
          }
        });
    }
  };

  const handleDelete = async () => {
    if (
      window.confirm(`Are you sure you want to delete ${props.project.name}?`)
    ) {
      await axios.delete("/api/projects", {
        params: {
          projectId: props.project._id,
        },
      });
      await axios.delete("/api/tasks", {
        params: {
          projectId: props.project._id,
        },
      });

      props.project.sourceFiles.map(async (file) => {
        await axios.delete("/api/storage/", {
          params: {
            bucket: import.meta.env.VITE_GCP_BUCKET,
            filePath: file?.file?.link.split("bucket/")[1],
          },
        });
      });

      queryClient.invalidateQueries(["projects", filterStatus, company?._id]);
      setOpen(false);
      navigate(`/projects/`);
    }
  };

  const createStep = () => {
    return (
      <Box sx={{ mt: 3 }}>
        <div>
          <TextField
            required
            label="Project Name"
            size="small"
            type="text"
            variant="outlined"
            fullWidth
            value={project.name}
            onChange={(e) => setProject({ ...project, name: e.target.value })}
            InputProps={{
              style: { fontWeight: "bold" },
            }}
            disabled={disableEdit}
          />
        </div>

        <Box sx={{ width: "100%", mt: 2 }} display="flex">
          <Box sx={{ width: "100%" }}>
            <Autocomplete
              options={w3c_languages || []}
              value={project.sourceLanguage}
              renderInput={(params) => (
                <TextField {...params} label="Source Language" />
              )}
              renderOption={(props, option) => {
                const { key, ...optionProps } = props;
                return (
                  <Box
                    key={key}
                    component="li"
                    sx={{ "& > img": { mr: 2, flexShrink: 0 } }}
                    {...optionProps}
                  >
                    {w3c_ai_languages.filter((opt) => opt?._id === option?._id)
                      .length > 0 ? (
                      // <AutoAwesomeIcon sx={{ mr: 1 }} />
                      <Typography sx={{ color: "#3daba6", mr: 2 }}>
                        AI
                      </Typography>
                    ) : (
                      <Box sx={{ mr: 4 }}></Box>
                    )}
                    {option?.name}
                  </Box>
                );
              }}
              size="small"
              getOptionLabel={(option) => option?.name}
              isOptionEqualToValue={(option, value) =>
                option?._id === value?._id
              }
              disabled={disableEdit || !isNew}
              onChange={(e, newValue) => {
                setProject({ ...project, sourceLanguage: newValue });
              }}
            />
          </Box>

          <Box sx={{ width: "100%", ml: 1 }}>
            <Autocomplete
              multiple
              size="small"
              filterSelectedOptions
              disableCloseOnSelect
              options={w3c_languages || []}
              value={project.targetLanguages}
              getOptionLabel={(option) => option.name}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Target Languages"
                  sx={{ color: "tomato" }}
                />
              )}
              renderOption={(props, option) => {
                const { key, ...optionProps } = props;
                return (
                  <Box
                    key={key}
                    component="li"
                    sx={{ "& > img": { mr: 2, flexShrink: 0 } }}
                    {...optionProps}
                  >
                    {w3c_ai_languages.filter((opt) => opt._id === option._id)
                      .length > 0 ? (
                      // <AutoAwesomeIcon sx={{ mr: 1 }} />
                      <Typography sx={{ color: "#3daba6", mr: 2 }}>
                        AI
                      </Typography>
                    ) : (
                      <Box sx={{ mr: 4 }}></Box>
                    )}
                    {option.name}
                  </Box>
                );
              }}
              onChange={(e, newValue) => {
                newValue !== null
                  ? setProject({ ...project, targetLanguages: newValue })
                  : setProject({ ...project, targetLanguages: [] });
              }}
              disabled={disableEdit || !isNew}
            />
          </Box>
        </Box>

        {nonSupported?.length > 0 && (
          <Alert variant="outlined" color="warning" sx={{ mt: 2, p: 1 }}>
            <Typography>
              AI translation is not yet available for&nbsp;
              {nonSupported?.map((lang, index) => {
                return (
                  <Typography
                    key={index}
                    sx={{ display: "inline", fontWeight: "bold" }}
                  >
                    {`${index !== 0 ? ", " : ""}${lang.name}`}
                  </Typography>
                );
              })}
              . Don't worry,{" "}
              <Link href="https://www.google.com" target="_blank" rel="noopener">
                Mother_Company
              </Link>
              's skilled human translators will provide an accurate and
              high-quality translation.
            </Typography>
          </Alert>
        )}

        <Autocomplete
          value={project?.subject}
          options={
            globalValues?.filter((item) => item.type === "Subject") || []
          }
          renderInput={(params) => <TextField {...params} label="Field" />}
          size="small"
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, value) => option?._id === value?._id}
          onChange={(e, newValue) => {
            newValue?._id?.length > 0
              ? setProject({ ...project, subject: newValue })
              : setProject({ ...project, subject: null });
          }}
          sx={{ mt: 2 }}
          disabled={disableEdit}
        />

        <Services
          service={project?.service}
          update={(newService) =>
            setProject({ ...project, service: newService })
          }
          disableEdit={disableEdit || !isNew}
          deliveryTime={deliveryTime}
          fullAIAdaptation={project.fullAIAdaptation}
        />

        {supported.length > 0 && (
          <Paper
            variant="outlined"
            sx={{
              mt: 2,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              p: 0.5,
              pr: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <Checkbox
                checked={project?.fullAIAdaptation}
                onChange={(e) =>
                  setProject({ ...project, fullAIAdaptation: e.target.checked })
                }
              />
              <Typography>
                Enable full <span style={{ color: "#60b6b2" }}>AI</span>{" "}
                adaptation
              </Typography>
            </Box>
            <Typography>$0.005</Typography>
          </Paper>
        )}
        <Collapse in={project.fullAIAdaptation}>
          <ul>
            <li>
              ⁠Customizes translations in real-time without prior engine
              training.
            </li>
            <li>
              ⁠Uses brand-specific assets like translation memories and
              glossaries.
            </li>
            <li>
              ⁠Ensures translations are accurate, contextually relevant, and
              brand-consistent.
            </li>
            <li>
              ⁠Utilizes cutting-edge AI techniques to improve translation
              quality.
            </li>
            <li>
              Upload your translation memories and glossaries from your{" "}
              <Link href="/company" target="_blank" rel="noopener">
                company profile page
              </Link>
              .
            </li>
          </ul>
        </Collapse>
      </Box>
    );
  };

  function a11yProps(index) {
    return {
      id: `simple-tab-${index}`,
      "aria-controls": `simple-tabpanel-${index}`,
    };
  }

  if (project) {
    return (
      <div>
        <div onClick={() => setOpen(true)}> {props.children}</div>

        <Dialog
          open={open}
          // onClose={() => {
          //   !isSubmitLoading && handleClose();
          // }}
          fullWidth
        >
          <DialogContent sx={{ width: "100%" }}>
            <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
              <Tabs
                value={value}
                onChange={handleChange}
                aria-label="basic tabs example"
              >
                <Tab label="Project" {...a11yProps(0)} />
                {!isNew && <Tab label="Instructions" {...a11yProps(1)} />}
                {/* {!isNew && <Tab label="Support" {...a11yProps(2)} />} */}
              </Tabs>
            </Box>
            <CustomTabPanel value={value} index={0}>
              {createStep()}
            </CustomTabPanel>
            <CustomTabPanel value={value} index={1}>
              <TextField
                sx={{ mt: 2 }}
                value={project.instructions}
                onChange={(event) =>
                  setProject({ ...project, instructions: event.target.value })
                }
                multiline
                fullWidth
                label="Instructions"
                variant="outlined"
                disabled={project?.status?.name === "Completed"}
              />
            </CustomTabPanel>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose} color="secondary" sx={{ mr: "auto" }}>
              Close
            </Button>
            {value === 1 && (
              <InstructionsHistory history={project?.history?.instructions}>
                <Button>History</Button>
              </InstructionsHistory>
            )}
            {project?.archived && (
              <Button color="error" onClick={() => handleDelete()}>
                Delete
              </Button>
            )}
            {!disableEdit &&
              !isNew &&
              canDelete &&
              project?.status?.name !== "In Progress" && (
                <Button
                  onClick={project.archived ? handleUnarchive : handleArchive}
                  color="warning"
                  variant="outlined"
                >
                  {project.archived ? "Unarchive" : "Delete"}
                </Button>
              )}

            <LoadingButton
              sx={{ fontWeight: "bold", color: "white" }}
              onClick={() => {
                props.isNew ? handleProjectAdd() : handleProjectEdit();
              }}
              variant="contained"
              loading={isSubmitLoading}
              disabled={
                disableCreate ||
                canEdit === false ||
                disableSave ||
                project.service.length === 0
              }
            >
              {props.isNew && !isSubmitLoading && "Create"}
              {props.isNew && isSubmitLoading && "Createing..."}
              {!props.isNew && !isSubmitLoading && "Save"}
              {!props.isNew && isSubmitLoading && "Saving..."}
            </LoadingButton>
          </DialogActions>
        </Dialog>
      </div>
    );
  } else return;
}
