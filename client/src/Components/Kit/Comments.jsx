import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { useDropzone } from "react-dropzone";
import {
  Typography,
  Box,
  Button,
  TextField,
  Paper,
  CircularProgress,
  Avatar,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import AddIcon from "@mui/icons-material/Add";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import moment from "moment";

export default function Comments(props) {
  const queryClient = useQueryClient();

  const [showRest, setShowRest] = useState(false);
  const [oldUpdatesCount, setOldUpdatesCount] = useState();
  const [update, setUpdate] = useState("");
  const [onFocus, setOnFocus] = useState(false);
  const [uploadPlace, setUploadPlace] = useState(false);
  const [files, setFiles] = useState([]);
  const [validateFiles, setValidateFiles] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [fetchComments, setFetchComments] = useState();

  const { data: commentsData } = useQuery(
    ["comments", props?.comments?.task],
    async () =>
      await axios.post("/api/tasks/comments", props.comments).then((res) => {
        return res.data; // Fix: Return the response data
      })
  );

  const onDrop = useCallback((acceptedFiles) => {
    setFiles(acceptedFiles);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop });

  useEffect(() => {
    if (props.comments) {
      setShowRest(false);
    }
  }, [props.comments, fetchComments]);

  const onSubmit = async () => {
    setSubmitted(true);

    // upload files ///////////////////
    const upload = async (file) => {
      const data = new FormData();
      data.append("file", file);
      data.append("width", 300);
      data.append("bucket", import.meta.env.VITE_GCP_BUCKET);
      data.append("folder", "users_files");
      data.append("name", file.name);
      data.append("saveFileObject", true);
      data.append("notImage", true);
      data.append(
        "fileData",
        JSON.stringify({
          uploader: props.commenter,
          task: props.taskID,
        })
      );

      const uploaded = await axios.post("/api/storage/upload", data);
      const fileData = uploaded.data;

      return Promise.resolve(fileData);
    };

    const uploadFiles = async () => {
      const filesData = await Promise.all(
        files.map((file) => {
          return upload(file);
        })
      );
      return Promise.resolve(filesData);
    };
    //////////////////////////////////

    const uploadFilesToTask = async () => {
      const uploadedFiles = await uploadFiles();

      return Promise.resolve(uploadedFiles);
    };

    const addUpdate = (uploadsFiles) => {
      axios
        .post("/api/tasks/add_comment", {
          commenter: props.commenter,
          commentType: props.commentType,
          task: props.taskID,
          comment: update,
          assignment: props.assignmentID || undefined,
          added: new Date(),
          files: files.length > 0 ? uploadsFiles : [],
        })
        .then((res) => {
          if (res.status === 200) {
            setFiles([]);
            setUpdate("");
            setOnFocus(false);
            setUploadPlace(false);
            setSubmitted(false);
            setFetchComments(Date.now());
            queryClient.invalidateQueries(["comments", props?.comments?.task]);
          }
        });
    };

    if (files.length > 0) {
      uploadFilesToTask().then((uploads) => {
        addUpdate(uploads);
      });
    } else addUpdate();
  };

  useEffect(() => {
    setOldUpdatesCount(commentsData?.length - 5);
  }, [commentsData]);

  const comments = (n1, n2) => {
    let updatesArray = commentsData?.map((update) => update).reverse();
    let selectedUpdates = updatesArray?.slice(n1, n2);

    if (updatesArray?.length > 0) {
      return (
        <Box mt="20px">
          {selectedUpdates?.map((update, index) => {
            return (
              <Paper
                variant="outlined"
                key={index}
                style={{
                  width: "100%",
                  margin: "15px 0 15px 0",
                  padding: "12px",
                }}
              >
                <Box>
                  <div
                    style={{
                      alignItems: "center",
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "10px",
                    }}
                  >
                    <Box sx={{ display: "flex" }}>
                      <Avatar
                        src={update?.commenter?.profile?.photo}
                        sx={{ width: 25, height: 25, mr: 1 }}
                        alt={update.commenter.name.first}
                      >
                        {update.commenter.name.first.charAt(0)}
                      </Avatar>

                      <b>
                        {update.commenter.name.first +
                          " " +
                          update.commenter.name.last}
                      </b>
                    </Box>

                    <Box
                      fontSize={13}
                      fontFamily={"Monospace"}
                      color="text.secondary"
                      style={{ display: "flex" }}
                    >
                      <Box>
                        {moment(update.added).format("MMMM Do YYYY, h:mm a")}
                      </Box>
                    </Box>
                  </div>
                  <Typography component="div" whiteSpace="pre">
                    {update.comment}
                  </Typography>
                  {update.files.length > 0 && (
                    <Box mt="10px">
                      {update.files?.map((file, index) => {
                        return (
                          <a
                            key={index}
                            href={file.link}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: "flex", textDecoration: "none" }}
                          >
                            <Box mr="5px" color="text.secondary">
                              <InsertDriveFileIcon
                                style={{ color: "#c4c4c4" }}
                                fontSize="small"
                              />
                            </Box>

                            <Box color="text.secondary">{file.name}</Box>
                          </a>
                        );
                      })}
                    </Box>
                  )}
                </Box>
              </Paper>
            );
          })}
        </Box>
      );
    }
  };

  function formatBytes(a, b = 2) {
    if (0 === a) return "0 Bytes";
    const c = 0 > b ? 0 : b,
      d = Math.floor(Math.log(a) / Math.log(1024));
    return (
      parseFloat((a / Math.pow(1024, d)).toFixed(c)) +
      " " +
      ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"][d]
    );
  }

  function removeFile(file) {
    const newFiles = [...files]; // make a var for the new array
    newFiles.splice(file, 1); // remove the file from the

    setFiles(newFiles); // update the state
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <TextField
          disabled={props.disabled}
          id="task-updates"
          label="Add comment"
          multiline
          variant="outlined"
          style={{ width: "100%" }}
          size="small"
          name="update"
          className="task-description form-control"
          // maxRows={3}
          // inputRef={register({ required: true })}
          onFocus={() => setOnFocus(true)}
          onBlur={() => {
            if (update.length === 0) {
              setOnFocus(false);
              setUploadPlace(false);
            }
          }}
          value={update}
          onChange={(e) =>
            e?.target?.value.length > 0
              ? setUpdate(e?.target?.value)
              : setUpdate("")
          }
        />

        {uploadPlace && (
          <Box my="5px">
            <div>
              <div
                {...getRootProps()}
                style={
                  validateFiles === null
                    ? {
                        borderStyle: "dotted",
                        borderColor: "grey",
                        borderRadius: "0.3rem",
                        textAlign: "center",
                        borderWidth: "2px",
                      }
                    : validateFiles === false && {
                        borderStyle: "dotted",
                        borderColor: "red",
                        borderRadius: "0.3rem",
                        textAlign: "center",
                      }
                }
              >
                <input {...getInputProps()} />
                {isDragActive ? (
                  <p>Drop files here...</p>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      marginTop: "10px",
                    }}
                  >
                    <AddIcon />
                    <p> Drag & drop here or click to browse</p>
                  </div>
                )}
                <ul
                  style={{
                    padding: 0,
                    maxWidth: "fit-content",
                    marginLeft: "auto",
                    marginRight: "auto",
                  }}
                >
                  {files?.map((file, index) => {
                    return (
                      <li key={file.path} style={{ display: "flex" }}>
                        <div
                          className="file-name"
                          style={{ fontWeight: "bold" }}
                        >
                          {file.path}
                        </div>
                        <div className="ml-3" style={{ width: "84px" }}>
                          {formatBytes(file.size)}
                        </div>
                        <div
                          className="ml-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFile(index);
                          }}
                        >
                          <i className="far fa-trash-alt clickable"></i>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="text-danger mb-3">
                {/* {validateFiles === false && "Required"} */}
              </div>
            </div>
          </Box>
        )}
        {onFocus && (
          <Box mt="10px" style={{ display: "flex" }}>
            <Box>
              <Button
                type="submit"
                color="primary"
                variant="contained"
                size="small"
                disabled={update.length === 0 || submitted}
              >
                {!submitted ? "Add" : <CircularProgress size={22} />}
              </Button>
            </Box>

            {files.length > 0 ? (
              <Box ml="10px">
                <Button
                  variant="outlined"
                  size="small"
                  disabled={update.length === 0 || submitted}
                  onClick={() => {
                    setFiles([]);
                    setUploadPlace(false);
                  }}
                >
                  Remove files
                </Button>
              </Box>
            ) : (
              <Box ml="10px">
                <Button
                  variant="outlined"
                  size="small"
                  disabled={update.length === 0}
                  onClick={() => setUploadPlace(!uploadPlace)}
                >
                  {!uploadPlace ? "Attach" : "Return"}
                </Button>
              </Box>
            )}
          </Box>
        )}
      </form>

      <div style={{ overflowWrap: "anywhere" }}>
        {comments(0, 5)}
        {!showRest && commentsData?.length > 5 && (
          <div style={{ textAlign: "center" }}>
            <Button
              variant="outlined"
              color="inherit"
              fullWidth
              endIcon={<ExpandMoreIcon />}
              onClick={() => setShowRest(true)}
            >
              {oldUpdatesCount} more comments
            </Button>
          </div>
        )}
        {showRest && comments(5)}
      </div>
    </div>
  );
}
