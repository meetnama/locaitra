import React, { useState } from "react";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { styled } from "@mui/material/styles";
import axios from "axios";
import { useProfile } from "../../../Logic/queries";
import { useQueryClient } from "@tanstack/react-query";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import DeleteIcon from "@mui/icons-material/Delete";

const VisuallyHiddenInput = styled("input")({
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  height: 1,
  overflow: "hidden",
  position: "absolute",
  bottom: 0,
  left: 0,
  whiteSpace: "nowrap",
  width: 1,
});

export default function UploadTBX({ companyId, list }) {
  const queryClient = useQueryClient();

  const { data: profile } = useProfile();

  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleFileUpload = async (event) => {
    setUploading(true);
    const files = event.target.files;
    const invalidFiles = [];

    try {
      for (const file of files) {
        // File size validation
        if (file.size > 100 * 1024 * 1024) {
          invalidFiles.push(file.name);
          continue; // Skip this file but process the rest
        }

        const fileData = {
          uploader: profile._id,
          size: file.size,
          createdAt: new Date().toISOString(),
        };

        const data = new FormData();
        data.append("file", file);
        data.append("bucket", import.meta.env.VITE_GCP_BUCKET);
        data.append("name", file.name);
        data.append("saveFileObject", true);
        data.append("folder", "TMX");
        data.append("notImage", true);
        data.append("fileData", JSON.stringify(fileData));

        try {
          const res = await axios.post("/api/storage/upload", data);

          await axios.put("/api/companies/add_glossary", {
            companyId,
            fileData: {
              file: res.data,
            },
          });

          queryClient.invalidateQueries(["company"]);
          // Success feedback
          queryClient.setQueryData(["snackbar"], {
            open: true,
            msg: `File "${file.name}" added successfully`,
            severity: "success",
          });
        } catch (error) {
          console.error(`Error uploading file "${file.name}":`, error);
          queryClient.setQueryData(["snackbar"], {
            open: true,
            msg: `Failed to upload "${file.name}"`,
            severity: "error",
          });
        }
      }

      if (invalidFiles.length > 0) {
        alert(
          `The following files exceed 100 MB and were not uploaded:\n${invalidFiles.join(
            "\n"
          )}`
        );
      }
    } catch (error) {
      console.error("Unexpected error during upload:", error);
      queryClient.setQueryData(["snackbar"], {
        open: true,
        msg: `Unexpected error during upload`,
        severity: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (item) => {
    if (window.confirm("Are you sure you want to delete the file?")) {
      setDeletingId(item._id);
      await axios.delete("/api/companies/delete_glossary", {
        params: {
          itemId: item._id,
          fileId: item.file._id,
          companyId: companyId,
        },
      });
      await axios.delete("/api/storage/", {
        params: {
          bucket: import.meta.env.VITE_GCP_BUCKET,
          filePath: item.file?.link.split("bucket/")[1],
        },
      });
      queryClient.invalidateQueries(["company"]);
      // Success feedback
      queryClient.setQueryData(["snackbar"], {
        open: true,
        msg: `File deleted successfully`,
        severity: "success",
      });
      setDeletingId(null);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ mt: 4 }}>
      {list.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 6,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexDirection: "column",
          }}
        >
          <Box>
            <Typography sx={{ fontWeight: "bold" }}>
              No Glossaries Found
            </Typography>
            <Typography>
              It looks like you haven’t added any glossary files yet. <br />
              Glossaries can help ensure consistent and accurate translations.{" "}
            </Typography>
          </Box>
          <Button
            sx={{ color: "white", mt: 3 }}
            component="label"
            role={undefined}
            variant="contained"
            tabIndex={-1}
            startIcon={
              uploading ? <CircularProgress size={18} /> : <CloudUploadIcon />
            }
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Add"}
            <VisuallyHiddenInput
              accept=".tbx, .xlsx"
              multiple
              type="file"
              onChange={(e) => handleFileUpload(e)}
            />
          </Button>
        </Paper>
      ) : (
        <Button
          sx={{ color: "white" }}
          component="label"
          role={undefined}
          variant="contained"
          tabIndex={-1}
          startIcon={
            uploading ? <CircularProgress size={18} /> : <CloudUploadIcon />
          }
          disabled={uploading}
        >
          {uploading ? "Uploading..." : "Add"}
          <VisuallyHiddenInput
            accept=".tbx"
            multiple
            type="file"
            onChange={(e) => handleFileUpload(e)}
          />
        </Button>
      )}

      {list !== undefined && list.length > 0 && (
        <Paper variant="outlined" sx={{ mt: 2, width: "100%" }}>
          <List>
            {list.map((item, index) => {
              return (
                <ListItem key={index}>
                  <ListItemAvatar>
                    <Avatar>
                      <InsertDriveFileIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText sx={{ width: "100%" }}>
                    {item?.file?.name}
                  </ListItemText>

                  <IconButton href={item?.file?.link} download>
                    <FileDownloadIcon />
                  </IconButton>
                  <IconButton onClick={() => handleDelete(item)}>
                    {deletingId === item._id ? (
                      <CircularProgress size={18} sx={{ ml: 0.2, mr: 0.5 }} />
                    ) : (
                      <DeleteIcon />
                    )}
                  </IconButton>
                </ListItem>
              );
            })}
          </List>
        </Paper>
      )}
    </Container>
  );
}
