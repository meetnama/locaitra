import React, { useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import {
  Box,
  Typography,
  ListItem,
  IconButton,
  Link,
  ListItemAvatar,
  Avatar,
  List,
  Button,
  Paper,
  ListItemText,
  useTheme,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import axios from "axios";
import CircularProgressWithLabel from "../../Kit/CircularProgressWithLabel";
import socket from "../../../socket";
import CheckCircle from "@mui/icons-material/CheckCircle";
import { useProfile } from "../../../Logic/queries";
import LoadingButton from "@mui/lab/LoadingButton";
import { useQueryClient } from "@tanstack/react-query";

const VALID_EXTENSIONS = [".xliff"];
const MAX_FILE_SIZE = 100 * 1000 * 1000; // 100 MB

function formatFileSize(fileSizeInBytes) {
  const ONE_MEGABYTE = 1000000;
  const sizeInMB = fileSizeInBytes / ONE_MEGABYTE;
  return sizeInMB >= 1
    ? `${sizeInMB.toFixed(2)} MB`
    : `${(fileSizeInBytes / 1000).toFixed(2)} KB`;
}

const FileList = ({
  files,
  uploading,
  uploadingIndex,
  uploadProgress,
  onRemove,
}) => (
  <Paper
    variant="outlined"
    sx={{
      display: "flex",
      flexDirection: "column",
      width: "100%",
      mb: 2,
    }}
  >
    <List sx={{ width: "100%" }}>
      {files.map((file, index) => (
        <div key={index}>
          <ListItem
            secondaryAction={
              <IconButton
                edge="end"
                aria-label="delete"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(index);
                }}
                disabled={uploading}
              >
                <DeleteIcon />
              </IconButton>
            }
          >
            <Link
              underline="none"
              href={file.link}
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
                      uploadingIndex > index
                        ? { backgroundColor: "#88b385" }
                        : {}
                    }
                  >
                    {uploadingIndex === index && uploadProgress === 100 ? (
                      <CheckCircle />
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
        </div>
      ))}
    </List>
  </Paper>
);

const DropZone = ({ onDrop, isDisabled, darkMode, documentName }) => {
  const { getRootProps, getInputProps } = useDropzone({
    accept: VALID_EXTENSIONS.join(","),
    maxFiles: 1,
    onDrop,
    disabled: isDisabled,
  });
  return (
    <Box
      sx={{
        p: 4,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        border: "2px dashed #cccccc",
        borderRadius: "5px",
        cursor: "pointer",
        backgroundColor: darkMode ? "" : "",
        "&:hover": {
          backgroundColor: darkMode ? "#545454" : "white",
        },
      }}
      {...getRootProps()}
    >
      <input
        {...getInputProps()}
        maxsize={MAX_FILE_SIZE}
        accept=".xliff"
        multiple={false}
      />
      <Box sx={{ py: 5 }}>
        <Typography fontWeight="bold" variant="h6">
          {documentName}
        </Typography>
        <CloudUploadIcon sx={{ fontSize: "64px", color: "grey", my: 2 }} />
        <Typography color="text.secondary">
          Drag & drop or click to select an <b>XLIFF</b> file
        </Typography>
      </Box>
    </Box>
  );
};

export default function AssignmentDeliver({
  task,
  project,
  document,
  assignmentID,
  completed,
}) {
  const queryClient = useQueryClient();
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const { data: profile } = useProfile();
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState(-1);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    const handleFileUploadProgress = (percentage) => {
      setUploadProgress(percentage);
    };
    socket.on("fileUploadProgress", handleFileUploadProgress);
    return () => {
      socket.off("fileUploadProgress", handleFileUploadProgress);
    };
  }, []);

  const handleDrop = (acceptedFiles) => {
    const originalFileName = document?.filename.split(".")[0];
    const acceptedFileName = acceptedFiles[0].name;
    if (acceptedFileName.includes(originalFileName)) {
      setFiles(acceptedFiles);
    } else {
      alert(
        "XLIFF file name does not include the original file name. Please select the correct file."
      );
    }
  };

  const handleFilesUpload = async () => {
    if (files.length === 0) return;
    const validFiles = files.filter(
      (file) =>
        file.size <= MAX_FILE_SIZE &&
        VALID_EXTENSIONS.includes(
          file.name.substring(file.name.lastIndexOf("."))
        )
    );
    if (validFiles.length !== files.length) {
      const invalidNames = files
        .filter((file) => !validFiles.includes(file))
        .map((file) => file.name)
        .join(", ");
      alert(
        `Invalid files: ${invalidNames}. Please upload an XLIFF file with size less than 100MB.`
      );
      return;
    }
    setUploading(true);
    // setUploadProgress(0);
    const filesIds = [];
    const uploadNextFile = async (currentIndex) => {
      if (currentIndex === validFiles.length) {
        const deliverData = new FormData();
        deliverData.append("task", JSON.stringify(task));
        deliverData.append("project", JSON.stringify(project));
        deliverData.append("assignmentID", assignmentID);
        deliverData.append("filesIds", JSON.stringify(filesIds));
        deliverData.append("assigneeID", profile._id);
        deliverData.append("timeNow", new Date().toISOString());
        validFiles.forEach((file) => {
          deliverData.append("files", file, file.name);
        });
        try {
          const response = await axios.put(
            "/api/tasks/add_targetfile",
            deliverData
          );
          if (response.status === 200) {
            setUploading(false);
            queryClient.invalidateQueries(["assignment", assignmentID]);
            queryClient.invalidateQueries(["assignment_stats"]);
            queryClient.invalidateQueries([
              "requests",
              { $nin: ["Completed", "Revision"] },
            ]);
            queryClient.invalidateQueries(["assignment_project", assignmentID]);
          }
        } catch (error) {
          console.error("Error delivering files:", error);
        }
        queryClient.setQueryData(["snackbar"], {
          open: true,
          msg: "XLIFF updated successfuly",
          severity: "success",
        });
        completed(true);
        return;
      }
      const file = validFiles[currentIndex];
      setUploadingIndex(currentIndex);
      const fileData = {
        uploader: {
          name: profile.name,
          email: profile.email,
          profile: profile._id,
          createdAt: new Date().toISOString(),
        },
        project: project._id,
        size: file.size,
        createdAt: new Date().toISOString(),
      };
      const data = new FormData();
      data.append("file", file);
      data.append("bucket", import.meta.env.VITE_GCP_BUCKET);
      data.append("folder", import.meta.env.VITE_PROJECTS_FOLDER);
      data.append("name", file.name);
      data.append("saveFileObject", true);
      data.append("notImage", true);
      data.append("fileData", JSON.stringify(fileData));
      try {
        const smartcatData = new FormData();
        smartcatData.append("documentId", document.id);
        smartcatData.append("file", file);
        await axios.put("/api/smartcat/translateWithXliff", smartcatData);
        const res = await axios.post("/api/storage/upload", data);
        if (res.status === 200) {
          filesIds.push(res.data);
          // setUploadProgress(0);
          await uploadNextFile(currentIndex + 1);
        }
      } catch (error) {
        console.error("Error uploading file:", error);
        setUploading(false);
      }
    };
    await uploadNextFile(0);
  };

  const handleFilesUpdate = async () => {
    if (files.length === 0) return;

    const validFiles = files.filter(
      (file) =>
        file.size <= MAX_FILE_SIZE &&
        VALID_EXTENSIONS.includes(
          file.name.substring(file.name.lastIndexOf("."))
        )
    );

    if (validFiles.length !== files.length) {
      const invalidNames = files
        .filter((file) => !validFiles.includes(file))
        .map((file) => file.name)
        .join(", ");
      alert(
        `Invalid files: ${invalidNames}. Please upload an XLIFF file with size less than 100MB.`
      );
      return;
    }

    setUploading(true);

    if (validFiles.length === 0) {
      setUploading(false);
      return;
    }

    const file = validFiles[0];
    setUploadingIndex(0);

    const smartcatData = new FormData();
    smartcatData.append("documentId", document.id);
    smartcatData.append("file", file);

    try {
      let updateXliff = await axios.put(
        "/api/smartcat/translateWithXliff",
        smartcatData
      );
      if (updateXliff.status === 200) {
        completed(true);
        queryClient.setQueryData(["snackbar"], {
          open: true,
          msg: "XLIFF updated successfuly",
          severity: "success",
        });
      } else {
        queryClient.setQueryData(["snackbar"], {
          open: true,
          msg: "Error updated successfuly",
          severity: "error",
        });
      }
    } catch (error) {
      console.error("Error translating file with XLIFF:", error);
      setUploading(false);
    }
  };

  const handleFileRemove = (index) => {
    setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index));
  };

  return (
    <Box sx={{ px: 2, pb: 2 }}>
      {files.length > 0 && (
        <>
          <FileList
            files={files}
            uploading={uploading}
            uploadingIndex={uploadingIndex}
            uploadProgress={uploadProgress}
            onRemove={handleFileRemove}
          />
          <Box sx={{ mt: 2, display: "flex", justifyContent: "end" }}>
            <Button
              color="secondary"
              onClick={(e) => {
                e.stopPropagation();
                setFiles([]);
              }}
              disabled={uploading}
              variant="outlined"
            >
              Cancel
            </Button>
            <LoadingButton
              loading={uploading}
              loadingPosition="start"
              startIcon={<CheckCircle />}
              color="primary"
              variant="contained"
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                task.status.name === "Completed"
                  ? handleFilesUpdate()
                  : handleFilesUpload();
              }}
              sx={{ ml: 2, color: "white" }}
            >
              {task.status.name === "Completed" ? "Update" : "Deliver"}
            </LoadingButton>
          </Box>
        </>
      )}

      {files.length === 0 && (
        <DropZone
          onDrop={handleDrop}
          isDisabled={uploading}
          darkMode={darkMode}
          documentName={document.filename}
        />
      )}
    </Box>
  );
}
