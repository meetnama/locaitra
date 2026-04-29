import {
  Avatar,
  Chip,
  Dialog,
  DialogContent,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
} from "@mui/material";
import React, { useState, useEffect } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import FileDownloadIcon from "@mui/icons-material/FileDownload";

export default function ClientAssets({ tmxList, glossariesList }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("tmx");
  const [list, setList] = useState([]);

  useEffect(() => {
    if (view === "tmx") {
      setList(tmxList);
    } else if (view === "glossaries") {
      setList(glossariesList);
    }
  }, [tmxList, glossariesList, view]);

  const ListView = () => {
    return (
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
            </ListItem>
          );
        })}
      </List>
    );
  };

  return (
    <div>
      <Avatar
        sx={{ ":hover": { cursor: "pointer" }, backgroundColor: "#3daba6" }}
        onClick={() => setOpen(true)}
      >
        <AutoAwesomeIcon />
      </Avatar>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogContent>
          <Stack direction="row" spacing={1}>
            <Chip
              label="Translation Memories"
              onClick={() => setView("tmx")}
              variant={view === "tmx" ? "contained" : "outlined"}
            />
            <Chip
              label="Glossaries"
              onClick={() => setView("glossaries")}
              variant={view === "glossaries" ? "contained" : "outlined"}
            />
          </Stack>
        </DialogContent>

        {view === "tmx" && tmxList?.length > 0 && <ListView list={tmxList} />}
        {view === "glossaries" && glossariesList?.length > 0 && (
          <ListView list={tmxList} />
        )}
      </Dialog>
    </div>
  );
}
