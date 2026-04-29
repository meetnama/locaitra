import * as React from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import {
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Link,
  Paper,
  Divider,
  IconButton,
  Typography,
  Avatar,
} from "@mui/material";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import moment from "moment";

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

export default function FileVersions(props) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState(false);

  React.useEffect(() => {
    if (props.open) {
      handleClickOpen();
      setFile(props.file);
    }
  }, [props.open, props.file]);

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    props.close(null);
  };

  return (
    <div>
      <Dialog
        open={open}
        onClose={handleClose}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle>Versions of: {file.file?.name}</DialogTitle>
        <DialogContent>
          {file.versions?.length > 0 ? (
            <Paper variant="outlined">
              <List>
                {file.versions.map((mapFile, index) => {
                  return (
                    <>
                      <ListItem key={index}>
                        <ListItemAvatar>
                          <Avatar>
                            <InsertDriveFileIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <Link
                          underline="none"
                          href={mapFile.link}
                          key={index}
                          target="_blank"
                          rel="noopener"
                          sx={{ display: "flex", alignItems: "center" }}
                        >
                          <ListItemText
                            primary={mapFile.name}
                            secondary={`${formatFileSize(
                              mapFile.size
                            )} - ${moment(new Date(mapFile?.createdAt)).format(
                              "MMM Do YYYY, HH:MM"
                            )}`}
                          />
                        </Link>
                      </ListItem>
                      {index + 1 !== file.versions?.length && <Divider />}
                    </>
                  );
                })}
              </List>
            </Paper>
          ) : (
            <Typography sx={{ textAlign: "center" }} color="text.secondary">
              No previous versions found
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Close</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
