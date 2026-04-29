import {
  Avatar,
  Box,
  Button,
  Link,
  ListItemAvatar,
  Paper,
  Typography,
} from "@mui/material";
import React, { useState } from "react";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import LoadingButton from "@mui/lab/LoadingButton";
import axios from "axios";
import TranslateIcon from "@mui/icons-material/Translate";

export default function ProjectTaskFiles({ task, smartcatProject }) {
  const [exporting, setExporting] = useState(false);

  const handleDownload = async (file) => {
    setExporting(true);
    try {
      const docsFilteredByTargetLanguage = (smartcatProject?.documents || []).filter(
        (doc) => doc?.targetLanguage === task?.targetLanguage?._id
      );

      const docsFilteredByFilename = docsFilteredByTargetLanguage.filter(
        (doc) => doc?.filename === file.name
      );

      const selectedDocument = docsFilteredByFilename[0];

      if (!selectedDocument) {
        console.error("No Smartcat document found for file:", file.name);
        alert("Translation not found for this file. Make sure the AI translation has completed.");
        setExporting(false);
        return;
      }

      const results = await axios.post("/api/smartcat/export_document", {
        documentIds: selectedDocument.id,
        type: "Target",
        mode: "Current",
      });

      if (results?.status !== 200 || !results?.data?.id) {
        throw new Error("Export request did not return a valid download ID");
      }

      const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      // Poll until Smartcat has prepared the export (up to 30s)
      let response = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        await delay(5000);
        try {
          response = await axios.get("/api/smartcat/download_document", {
            params: { downloadId: results.data.id },
            responseType: "blob",
          });
          if (response.status === 200) break;
        } catch (pollError) {
          if (attempt === 5) throw pollError;
        }
      }

      if (!response || response.status !== 200) {
        throw new Error("Download timed out — Smartcat export not ready");
      }

      const disposition = response.headers["content-disposition"] || "";
      let filename = file.name; // fallback to original filename
      const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (filenameMatch?.[1]) {
        filename = filenameMatch[1].replace(/['"]/g, "");
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting/downloading:", error);
      alert("Download failed: " + (error.response?.data?.error || error.message));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box>
      {task.sourceFiles?.map((file, index) => {
        return (
          <Paper key={index} variant="outlined" sx={{ p: 2, mb: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <ListItemAvatar>
                <Avatar>
                  <InsertDriveFileIcon />
                </Avatar>
              </ListItemAvatar>
              <Typography>{file?.file.name}</Typography>
            </Box>
            <Box sx={{ mt: 2 }}>
              <LoadingButton
                variant="contained"
                loading={exporting}
                loadingPosition="start"
                startIcon={<TranslateIcon />}
                onClick={() => handleDownload(file?.file)}
                sx={{ color: "white" }}
              >
                {exporting
                  ? "Exporting Translation..."
                  : "Download Translation"}
              </LoadingButton>

              <Link href={task?.targetFiles[index]?.file?.link}>
                <Button variant="outlined" sx={{ ml: 1 }}>
                  Download XLIFF
                </Button>
              </Link>
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}
