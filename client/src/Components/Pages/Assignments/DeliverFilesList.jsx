import React, { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import Avatar from "@mui/material/Avatar";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Dialog from "@mui/material/Dialog";
import CodeIcon from "@mui/icons-material/Code";
import { Box, Typography } from "@mui/material";
import AssignmentDeliver from "./AssignmentDeliver";

function SimpleDialog(props) {
  const { onClose, open, docs, task, project, assignment } = props;

  const [view, setView] = useState("files");
  const [selectedDoc, setSelectedDoc] = useState();

  const handleClose = () => {
    onClose();
    setView("files");
  };

  return (
    <Dialog onClose={handleClose} open={open} fullWidth>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          p: 2,
        }}
      >
        <Box>
          <Typography fontWeight="bold" variant="h6">
            Upload Translation
          </Typography>
          <Typography
            fontWeight="bold"
            variant="subtitle2"
            color="text.secondary"
          >
            {`${task.sourceLanguage.name} > ${task.targetLanguage.name}`}
          </Typography>
        </Box>
        <Box>
          {view === "delivering" && (
            <Button variant="outlined" onClick={() => setView("files")}>
              Back
            </Button>
          )}
        </Box>
      </Box>
      {
        <List sx={{ pt: 0 }}>
          {view === "files" &&
            docs?.map((doc, index) => (
              <ListItem
                disablePadding
                key={index}
                onClick={() => {
                  setSelectedDoc(doc);
                  setView("delivering");
                }}
              >
                <ListItemButton>
                  <ListItemAvatar>
                    <Avatar>
                      <CodeIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText primary={doc.filename} />
                </ListItemButton>
              </ListItem>
            ))}
        </List>
      }

      {view === "delivering" && (
        <Box>
          <AssignmentDeliver
            task={task}
            project={project}
            document={selectedDoc}
            assignmentID={assignment._id}
            completed={(v) => {
              if (v === true) {
                setView("files");
                handleClose();
              }
            }}
          />
        </Box>
      )}
    </Dialog>
  );
}

export default function DeliverFilesList({
  task,
  setTaskDelivery,
  smartcatDocuments,
  project,
  assignment,
}) {
  const [open, setOpen] = useState(false);
  const [docs, setDocs] = useState([]);

  useEffect(() => {
    let docs = smartcatDocuments?.filter(
      (doc) => doc?.targetLanguage === task?.targetLanguage?._id
    );
    setDocs(docs);
  }, [smartcatDocuments, task]);

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  return (
    <div>
      <Button variant="outlined" onClick={handleClickOpen}>
        {task.status.name === "Completed" ? "Update" : "Deliver"}
      </Button>
      <SimpleDialog
        docs={docs}
        open={open}
        task={task}
        project={project}
        assignment={assignment}
        onClose={handleClose}
        selected={(selected) => {
          setTaskDelivery({ task, selected });
          handleClose();
        }}
      />
    </div>
  );
}
