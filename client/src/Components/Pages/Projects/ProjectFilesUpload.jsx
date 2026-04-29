import React, { useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import {
  Box,
  Typography,
  ListItem,
  IconButton,
  Link,
  ListItemAvatar,
  ListItemText,
  Avatar,
  List,
  Divider,
  Button,
  CircularProgress,
  TextField,
  Paper,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import axios from "axios";
import CircularProgressWithLabel from "../../Kit/CircularProgressWithLabel";
import socket from "../../../socket";
import { useTheme } from "@emotion/react";

const validExtensions = [
  ".doc",
  ".docx",
  ".odt",
  ".txt",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".jpg",
  ".jpeg",
  ".png",
];

function formatFileSize(fileSizeInBytes) {
  const ONE_MEGABYTE = 1000000;
  const sizeInMB = fileSizeInBytes / ONE_MEGABYTE;
  if (sizeInMB >= 1) {
    return sizeInMB.toFixed(2) + " MB";
  } else {
    const sizeInKB = fileSizeInBytes / 1000;
    return sizeInKB.toFixed(2) + " KB";
  }
}

export default function ProjectFilesUpload(props) {
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = React.useState(false);
  const [uploadingIndex, setUploadingIndex] = React.useState(-1);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [uploadingToMatecat, setUploadingToMatecat] = React.useState(false);
  const [instructions, setInstructions] = React.useState("");

  useEffect(() => {
    if (props.files?.length > 0) {
      setFiles(props.files);
    } else setFiles([]);
  }, [props.files]);

  useEffect(() => {
    // Set up event listener for fileUploadProgress
    socket.on("fileUploadProgress", (percentage) => {
      // Handle the progress update here
      setUploadProgress(percentage);
    });

    // Clean up the event listener when the component unmounts
    return () => {
      socket.off("fileUploadProgress");
    };
  }, []);

  useEffect(() => {
    if (files.length > 0) {
      props.isUploading(true);
    } else {
      props.isUploading(false);
    }
  }, [files]);

  const { getRootProps, getInputProps } = useDropzone({
    // accept: validExtensions.join(","),
    maxFiles: 15,
    onDrop: (acceptedFiles) => {
      // Filter out duplicates
      const filteredFiles = acceptedFiles.filter(
        (newFile) =>
          !files.some(
            (existingFile) =>
              existingFile.name === newFile.name &&
              existingFile.size === newFile.size
          )
      );

      // Check the total number of files
      if (files.length + filteredFiles.length <= 15) {
        setFiles((prevFiles) => [...prevFiles, ...filteredFiles]);
      } else {
        window.alert("Maximum number of files is 15");
      }
    },
    disabled: uploading || uploadingToMatecat,
  });

  // const uploadToMatecat = () => {
  //   return new Promise(async (resolve, reject) => {
  //     try {
  //       const projectFormData = new FormData();

  //       files.forEach((file, index) => {
  //         projectFormData.append(`files`, file, file.name);
  //       });

  //       // Arrange target languages
  //       let targetLanguages = props.project.targetLanguages
  //         .map((item) => item._id)
  //         .join(",");

  //       // Arrange translation memories
  //       let translationMemories = company.translationMemories
  //         .map((item) => {
  //           if (props.project.translationMemories.includes(item.file)) {
  //             return item.data.new_keys[0];
  //           }
  //           return null;
  //         })
  //         .filter((item) => item !== null)
  //         .join(",");

  //       projectFormData.append("project_name", props.project.name);
  //       projectFormData.append("source_lang", props.project.sourceLanguage._id);
  //       projectFormData.append("target_lang", targetLanguages);
  //       projectFormData.append("company_id", company._id);
  //       projectFormData.append("project_id", props.project._id);
  //       projectFormData.append("private_tm_key", translationMemories);
  //       projectFormData.append("instructions", instructions);

  //       console.log("projectFormData", projectFormData);

  //       let MatecatNewProject = await axios.post(
  //         "/api/projects/matecat_new_project",
  //         projectFormData
  //       );

  //       console.log("MatecatNewProject", MatecatNewProject);
  //       resolve(MatecatNewProject.data); // Resolve the promise with the result
  //     } catch (error) {
  //       console.error(error);
  //       reject(error); // Reject the promise with the error
  //     }
  //   });
  // };

  const uploadToSmartcat = () => {
    return new Promise(async (resolve, reject) => {
      try {
        const projectFormData = new FormData();

        files.forEach((file, index) => {
          projectFormData.append(`files`, file, file.name);
        });

        // Arrange target languages
        let targetLanguages = props.project.targetLanguages.map(
          (item) => item._id
        );

        let smartcatProject = JSON.stringify({
          name: props.project._id,
          sourceLanguage: props.project.sourceLanguage._id,
          targetLanguages: targetLanguages,
          workflowStages: ["Translation"],
        });

        projectFormData.append("value", smartcatProject);

        let results = await axios.post(
          "/api/smartcat/create_project",
          projectFormData
        );

        // function getTotalWordCount(projectData) {
        //   if (!projectData || !projectData.documents) {
        //     return 0;
        //   }

        //   const uniqueFilenames = new Set();
        //   let totalWordCount = 0;

        //   for (const document of projectData.documents) {
        //     if (!uniqueFilenames.has(document.filename)) {
        //       uniqueFilenames.add(document.filename);
        //       totalWordCount += document.wordsCount;
        //     }
        //   }

        //   return totalWordCount;
        // }

        // let wordcount = getTotalWordCount(results.data);

        if (results.status === 200) {
          let updatedProject = {
            _id: props.project._id,
            Smartcat_project: results.data,
            // volume: wordcount,
            externalTools: {
              smartcat: true,
              matecat: false,
            },
          };

          if (instructions.length > 0) {
            updatedProject.instructions = instructions;
            updatedProject.history.instructions[0] = {
              added: new Date().toISOString(),
              text: instructions || "",
            };
          }

          await axios.put("/api/projects", updatedProject);

          // Wait for all task updates to complete
          await Promise.all(
            props.project.tasks.map(async (task) => {
              return await axios.put("/api/tasks", {
                _id: task._id,
                // wordcount: wordcount,
              });
            })
          );

          resolve({ project: results.data, updatedProject }); // Resolve the promise with the result
        }
      } catch (error) {
        console.error(error);
        reject(error); // Reject the promise with the error
      }
    });
  };

  const handleFilesUploads = async () => {
    if (files.length === 0) {
      return;
    }

    const invalidFiles = [];
    const validFiles = [];
    files.forEach((file) => {
      if (file.size > 100000000) {
        invalidFiles.push(file);
      } else if (
        !validExtensions.includes(
          file.name.substring(file.name.lastIndexOf("."))
        )
      ) {
        invalidFiles.push(file);
      } else {
        validFiles.push(file);
      }
    });

    if (invalidFiles.length > 0) {
      const invalidNames = invalidFiles.map((file) => file.name).join(", ");
      alert(
        `Invalid files: ${invalidNames}. Please upload files with size less than 100MB and with one of the following extensions: .doc, .docx, .odt, .txt, .xls, .xlsx, .ppt, .pptx`
      );
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const uploadNextFile = async (currentIndex) => {
      if (currentIndex === validFiles.length) {
        setUploadingToMatecat(true);
        setUploadingIndex(-1);

        try {
          await uploadToSmartcat(validFiles);
        } catch (error) {
          // Smartcat is optional — continue even if it fails (e.g. offline)
          console.warn("Smartcat integration skipped:", error?.message || error);
        }

        // all files have been uploaded
        props.update();
        setUploadingIndex(-1);
        setUploadProgress(0);
        setUploading(false);
        setUploadingToMatecat(false);
        props.isUploading(false);

        return;
      }

      const file = validFiles[currentIndex];

      setUploadingIndex(currentIndex);

      const fileData = {
        uploader: props.profileId,
        project: props.projectId,
        size: file.size,
        createdAt: new Date().toISOString(),
      };

      const data = new FormData();
      data.append("file", file);
      data.append("bucket", import.meta.env.VITE_GCP_BUCKET);
      data.append("name", file.name);
      data.append("saveFileObject", true);
      data.append("folder", import.meta.env.VITE_PROJECTS_FOLDER);
      data.append("notImage", true);
      data.append("fileData", JSON.stringify(fileData));

      try {
        const res = await axios.post("/api/storage/upload", data);
        if (res.status === 200) {
          const response = await axios.put("/api/projects/add_sourcefile", {
            projectId: props.projectId,
            fileId: res.data,
          });
          if (response.status === 200) {
            setUploadingIndex(currentIndex);

            setUploadProgress(0);

            await uploadNextFile(currentIndex + 1); // upload the next file recursively
          }
        }
      } catch (error) {
        console.error(JSON.stringify(error));
      }
    };

    await uploadNextFile(0); // start the recursive upload from the first file
  };

  const handleFileRemove = (index) => {
    setFiles((prevFiles) => {
      const newFiles = [...prevFiles];
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  const filesArea = () => {
    return (
      <Paper
        variant="outlined"
        sx={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
        }}
      >
        <List sx={{ width: "100%", p: 0, m: 0 }}>
          {files.map((file, index) => {
            return (
              <>
                {index !== 0 && <Divider />}
                <ListItem
                  key={index}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      aria-label="delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFileRemove(index);
                      }}
                      disabled={uploading || uploadingToMatecat}
                      sx={{ mr: 0.5 }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <Link
                    underline="none"
                    href={file.link}
                    key={index}
                    target="_blank"
                    rel="noopener"
                    sx={{ display: "flex", alignItems: "center" }}
                  >
                    <ListItemAvatar>
                      {uploadingIndex === index ? (
                        <CircularProgressWithLabel value={uploadProgress} />
                      ) : (
                        <Avatar
                          sx={
                            uploadingIndex > index || uploadingToMatecat
                              ? { backgroundColor: "#88b385" }
                              : {}
                          }
                        >
                          {uploadingIndex === index &&
                          uploadProgress === 100 ? (
                            <CircularProgress />
                          ) : (
                            <InsertDriveFileIcon />
                          )}
                        </Avatar>
                      )}
                    </ListItemAvatar>

                    <ListItemText
                      primary={file.name}
                      secondary={formatFileSize(file.size)}
                    />
                  </Link>
                </ListItem>
              </>
            );
          })}
        </List>
      </Paper>
    );
  };

  const uploadArea = (step) => {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          border: "2px dashed #cccccc",
          borderRadius: "5px",
          cursor: uploading || uploadingToMatecat ? "wait" : "pointer",
          backgroundColor: darkMode ? "" : "",
          "&:hover": {
            backgroundColor: darkMode ? "#545454" : "White",
          },
        }}
        {...getRootProps()}
      >
        <input
          {...getInputProps()}
          maxsize={100000000}
          accept=".doc, .docx, .odt, .txt, .xls, .xlsx, .ppt, .pptx"
        />
        <Box sx={{ py: step !== "filesAdded" ? 10 : 5 }}>
          {step !== "filesAdded" && (
            <>
              <Typography variant="h3">Add Source Files</Typography>
              <CloudUploadIcon
                sx={{ fontSize: "64px", color: "grey", mt: 6 }}
              />
            </>
          )}
          <Typography variant="h6">
            drag & drop or click to add files
          </Typography>
          <Typography color="text.secondary">
            .doc .docx .odt .txt .xls .xlsx .ppt .pptx
          </Typography>
        </Box>
      </Box>
    );
  };

  const uploadActions = () => {
    return (
      <Box sx={{ mb: 2, display: "flex", justifyContent: "end" }}>
        <Button
          variant="outlined"
          onClick={(e) => {
            e.stopPropagation();
            setFiles([]);
            setInstructions("");
          }}
          disabled={uploading || uploadingToMatecat}
        >
          Cancel
        </Button>
        <Button
          startIcon={
            uploadingToMatecat ? (
              <CircularProgress size={22} />
            ) : (
              <CloudUploadIcon />
            )
          }
          variant="contained"
          disabled={uploading || uploadingToMatecat}
          onClick={(e) => {
            e.stopPropagation();
            handleFilesUploads();
          }}
          sx={{ color: "white", fontWeight: "bold", ml: 2 }}
        >
          {uploadingToMatecat ? "Analysing files..." : "Upload"}
        </Button>
      </Box>
    );
  };

  const instructionsArea = () => {
    return (
      <TextField
        value={instructions}
        onChange={(event) => setInstructions(event.target.value)}
        multiline
        fullWidth
        label="Instructions"
        variant="outlined"
        disabled={uploading || uploadingToMatecat}
      />
    );
  };

  if (files.length === 0 && instructions.length === 0) {
    return uploadArea();
  } else {
    return (
      <Box>
        {filesArea()}
        <Box sx={{ mt: 2 }}>{uploadArea("filesAdded")}</Box>
        <Box sx={{ mt: 2 }}>{instructionsArea()}</Box>
        <Box sx={{ mt: 2 }}>{uploadActions()}</Box>
      </Box>
    );
  }
}
