import React, { useState, useRef } from "react";
import Button from "@mui/material/Button";
import ButtonGroup from "@mui/material/ButtonGroup";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import Grow from "@mui/material/Grow";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useCompany } from "../../../Logic/queries";
import { CircularProgress } from "@mui/material";

const options = ["Delete", "Restore"];

export default function ActionButton({ project }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: company } = useCompany();

  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(1);

  const handleMenuItemClick = (event, index) => {
    setSelectedIndex(index);
    setOpen(false);
  };

  const handleToggle = () => {
    setOpen((prevOpen) => !prevOpen);
  };

  const handleClose = (event) => {
    if (anchorRef.current && anchorRef.current.contains(event.target)) {
      return;
    }

    setOpen(false);
  };

  const handleDelete = async () => {
    setIsLoading(true);
    let smartcatProject = project?.Smartcat_project;

    if (
      window.confirm(
        `Are you sure you want to delete ${project?.name}? It Can't be restored.`
      )
    ) {
      await axios.delete("/api/projects", {
        params: {
          projectId: project?._id,
        },
      });
      await axios.delete("/api/tasks", {
        params: {
          projectId: project?._id,
        },
      });
      await axios.delete("/api/smartcat/delete_project", {
        params: {
          smartcatProjectId: smartcatProject?.id,
        },
      });

      project?.sourceFiles.map(async (file) => {
        await axios.delete("/api/storage/", {
          params: {
            bucket: import.meta.env.VITE_GCP_BUCKET,
            filePath: file?.file?.link.split("bucket/")[1],
          },
        });
      });

      queryClient.invalidateQueries(["projects", "deleted", company?._id]);
      setIsLoading(false);
      navigate(`/projects`);
    }
  };

  const handleRestore = async () => {
    setIsLoading(true);

    await axios.put("/api/projects", {
      _id: project._id,
      archived: false,
      status: { name: "Created", _id: "Created" },
    });

    project.tasks.map(async (task) => {
      await axios.put("/api/tasks", {
        _id: task._id,
        status: { name: "Created", _id: "Created" },
      });
    });

    queryClient.invalidateQueries(["project", project?._id]);
    queryClient.invalidateQueries(["tasks", project?._id]);
    setIsLoading(false);
  };

  const handleClick = () => {
    if (selectedIndex === 0) {
      handleDelete();
    }
    if (selectedIndex === 1) {
      handleRestore();
    }
  };

  return (
    <React.Fragment>
      <ButtonGroup
        variant="contained"
        ref={anchorRef}
        aria-label="Button group with a nested menu"
        color={selectedIndex === 1 ? "warning" : "error"}
        disabled={isLoading}
      >
        <Button onClick={handleClick}>
          {isLoading ? <CircularProgress size={20} /> : options[selectedIndex]}
        </Button>
        <Button
          size="small"
          aria-controls={open ? "split-button-menu" : undefined}
          aria-expanded={open ? "true" : undefined}
          aria-label="select merge strategy"
          aria-haspopup="menu"
          onClick={handleToggle}
        >
          <ArrowDropDownIcon />
        </Button>
      </ButtonGroup>
      <Popper
        sx={{ zIndex: 1 }}
        open={open}
        anchorEl={anchorRef.current}
        role={undefined}
        transition
        disablePortal
      >
        {({ TransitionProps, placement }) => (
          <Grow
            {...TransitionProps}
            style={{
              transformOrigin:
                placement === "bottom" ? "center top" : "center bottom",
            }}
          >
            <Paper>
              <ClickAwayListener onClickAway={handleClose}>
                <MenuList id="split-button-menu" autoFocusItem>
                  {options.map((option, index) => (
                    <MenuItem
                      key={option}
                      disabled={index === 2}
                      selected={index === selectedIndex}
                      onClick={(event) => handleMenuItemClick(event, index)}
                    >
                      {option}
                    </MenuItem>
                  ))}
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Grow>
        )}
      </Popper>
    </React.Fragment>
  );
}
