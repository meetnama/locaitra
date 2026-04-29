import React from "react";
import {
  Paper,
  Typography,
  Box,
  Divider,
  IconButton,
  Link,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import Avatar from "@mui/material/Avatar";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import axios from "axios";
import CircularProgressWithLabel from "./CircularProgressWithLabel";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useQueryClient } from "@tanstack/react-query";
import socket from "../../socket";
import FileVersions from "./FileVersions";
import moment from "moment";
import DownloadIcon from "@mui/icons-material/Download";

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

export default function FilesList(props) {
  const queryClient = useQueryClient();
  const [files, setFiles] = React.useState([]);
  const [uploadingIndex, setUploadingIndex] = React.useState(-1);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [anchorEl, setAnchorEl] = React.useState(null);
  const [selectedIndex, setSelectedIndex] = React.useState(null);
  const [showPreviousVersions, setShowPreviousVersions] = React.useState(null);
  const open = Boolean(anchorEl);

  React.useEffect(() => {
    if (props.files?.length > 0) {
      setFiles(props.files);
    } else setFiles([]);
  }, [props.files]);

  React.useEffect(() => {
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

  const handleFileReUpload = async (event) => {
    let fileIndex = selectedIndex;
    let originalFileId = props.files[fileIndex].file._id;
    setAnchorEl(null);
    const file = event.target.files[0];
    if (!file) {
      return;
    }

    if (file.size > 100000000) {
      alert(
        `Invalid file: ${file.name}. Please upload files with size less than 100MB.`
      );
      return;
    }

    const allowedExtensions = [".xliff"];
    const extension = file.name.substring(file.name.lastIndexOf("."));
    if (!allowedExtensions.includes(extension)) {
      alert(
        `Invalid file: ${file.name}. Please upload files with one of the following extensions: .doc, .docx, .txt, .xls, .xlsx, .ppt, .pptx, .pdf, .jpg, jpeg, png`
      );
      return;
    }

    //alert user if selected files don't match source files names
    const sourceFileName = props.files[fileIndex].file.name;

    if (sourceFileName !== file.name) {
      alert(`The selected file doesn't match the source file.`);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadingIndex(fileIndex);

    const fileData = {
      uploader: props.uploader,
      project: props.project._id,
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
      const res = await axios.post("/api/storage/upload", data);
      if (res.status === 200) {
        const fileId = res.data;

        const response = await axios.put("/api/tasks/add_updated_targetfile", {
          taskId: props.task._id,
          newFileId: fileId,
          originalFileId: originalFileId,
        });

        if (response.status === 200) {
          setUploadingIndex(-1);
          setUploadProgress(0);
          setUploading(false);
          queryClient.invalidateQueries(["assignment", props.assignmentID]);
          queryClient.invalidateQueries([
            "assignment_project",
            props.assignmentID,
          ]);

          return;
        }
      }
    } catch (error) {
      console.error(JSON.stringify(error));
    }
  };

  let customSecondaryAction = (file, index) => {
    return (
      <Box sx={{ display: "flex" }}>
        <Tooltip title="Download">
          <Link
            underline="none"
            href={file.file?.link}
            key={index}
            target="_blank"
            rel="noopener"
            sx={{ display: "flex", alignItems: "center" }}
          >
            <IconButton>
              <DownloadIcon />
            </IconButton>
          </Link>
        </Tooltip>

        {!props.client && props.title === "Target Files" && (
          <>
            <IconButton
              onClick={(e) => {
                setAnchorEl(e.currentTarget);
                setSelectedIndex(index);
              }}
              disabled={uploading}
            >
              <MoreVertIcon />
            </IconButton>
            <Menu
              id="basic-menu"
              anchorEl={anchorEl}
              open={open}
              onClose={() => setAnchorEl(null)}
              MenuListProps={{
                "aria-labelledby": "basic-button",
              }}
            >
              {props?.title === "Target Files" && props.canEdit && (
                <MenuItem
                  disabled
                  onClick={() => {
                    document.getElementsByName("file")[selectedIndex].click();
                  }}
                >
                  Upload new version
                  <input
                    hidden
                    type="file"
                    name="file"
                    onChange={(e) => handleFileReUpload(e)}
                    maxsize={100000000}
                    accept=".xliff"
                  />
                </MenuItem>
              )}
              <MenuItem
                onClick={() =>
                  setShowPreviousVersions(props.files[selectedIndex])
                }
              >
                Previous versions
              </MenuItem>
            </Menu>
          </>
        )}
      </Box>
    );
  };

  return (
    <Paper variant="outlined" sx={{ width: "100%" }}>
      <Box
        display="flex"
        sx={{ p: 2, justifyContent: "space-between", alignItems: "center" }}
      >
        <Typography>{props.title}</Typography>
        {props.secondaryAction}
      </Box>
      {files.length > 0 && <Divider />}

      {files.length > 0 && (
        <List>
          {files.map((file, index) => {
            return (
              <ListItem
                key={index}
                secondaryAction={customSecondaryAction(file, index)}
                sx={{ whiteSpace: "wrap" }}
              >
                <Link
                  underline="none"
                  href={file.file?.link}
                  key={index}
                  target="_blank"
                  rel="noopener"
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    width: "100%",
                  }}
                >
                  <ListItemAvatar>
                    {uploadingIndex === index ? (
                      <CircularProgressWithLabel value={uploadProgress} />
                    ) : (
                      <Avatar>
                        <InsertDriveFileIcon />
                      </Avatar>
                    )}
                  </ListItemAvatar>

                  <ListItemText
                    primary={
                      <Typography
                        sx={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          mr:
                            !props.client && props.title === "Target Files"
                              ? 8
                              : 2,
                        }}
                      >
                        {file.file?.name}
                      </Typography>
                    }
                    secondary={`${formatFileSize(file.file?.size)} - ${moment(
                      file.file?.createdAt
                    ).format("MMM Do YYYY, h:mm A")}`}
                  />
                </Link>
              </ListItem>
            );
          })}
        </List>
      )}

      {showPreviousVersions && (
        <FileVersions
          open={true}
          file={showPreviousVersions}
          close={(value) => setShowPreviousVersions(value)}
        />
      )}
    </Paper>
  );
}
