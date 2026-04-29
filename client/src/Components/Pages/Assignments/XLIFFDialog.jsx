import React, { useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import axios from "axios";
import CodeIcon from "@mui/icons-material/Code";
import LoadingButton from "@mui/lab/LoadingButton";

export default function XLIFFDialog({ task, project }) {
  const [showTargetFilesList, setShowTargetFilesList] = useState(false);
  const [exporting, setExporting] = useState(false);

  const downloadXLIFF = async (sourceFile) => {
    setExporting(true);
    let docsFilteredByTargetLanguage =
      project.Smartcat_project?.documents?.filter(
        (doc) => doc?.targetLanguage === task?.targetLanguage?._id
      );

    let docsFilteredByFilename = docsFilteredByTargetLanguage.filter(
      (doc) => doc?.filename === sourceFile.file.name
    );

    let selectedDocument = docsFilteredByFilename[0];

    // export xliff
    let results = await axios.post("/api/smartcat/export_document", {
      documentIds: selectedDocument.id,
      type: "xliff",
    });

    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    let initiateDownload = async () => {
      await delay(5000);

      let response = await axios.get("/api/smartcat/download_document", {
        params: { downloadId: results?.data?.id },
        responseType: "blob",
      });

      const disposition = response.headers["content-disposition"];
      const filename = disposition.split("filename=")[1].replace(/"/g, "");
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");

      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setExporting(false);
    };

    if (results?.status === 200) {
      initiateDownload();
    }
  };

  return (
    <Box>
      <Button
        variant="outlined"
        color="secondary"
        onClick={() => setShowTargetFilesList(true)}
      >
        XLIFF
      </Button>
      <Dialog
        open={showTargetFilesList}
        onClose={() => setShowTargetFilesList(false)}
        fullWidth
      >
        <DialogTitle>
          XLIFF Files{" "}
          {`(${task.sourceLanguage?._id} > ${task.targetLanguage?._id})`}
        </DialogTitle>
        <DialogContent>
          <Paper variant="outlined">
            <List>
              {task?.sourceFiles?.map((file, index) => {
                return (
                  <ListItem
                    key={index}
                    secondaryAction={
                      <LoadingButton
                        loading={exporting}
                        startIcon={<DownloadIcon />}
                        variant="outlined"
                        onClick={() => downloadXLIFF(file)}
                        loadingPosition="start"
                      >
                        {exporting ? "Exporting..." : "Download"}
                      </LoadingButton>
                    }
                  >
                    <ListItemAvatar>
                      <Avatar>
                        <CodeIcon />
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      sx={{ whiteSpace: "wrap" }}
                      primary={file.file.name}
                    />
                  </ListItem>
                );
              })}
            </List>
          </Paper>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
