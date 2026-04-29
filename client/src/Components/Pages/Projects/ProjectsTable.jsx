import React, { useState, useEffect } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import {
  Typography,
  Paper,
  Chip,
  Skeleton,
  Avatar,
  Tooltip,
  Box,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import ProgressBar from "../../Kit/ProgressBar";
import moment from "moment";

function Row(props) {
  const theme = useTheme();
  const navigate = useNavigate();

  const { project } = props;

  const [targetCodes, setTargetCodes] = useState([]);

  useEffect(() => {
    let codes = project.targetLanguages.map((target) => {
      return target._id;
    });
    setTargetCodes(codes);
  }, [project]);

  if (Object.keys(project).length > 0) {
    return (
      <React.Fragment>
        <TableRow
          sx={{
            ":hover": {
              cursor: "pointer",
              bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
            },
          }}
          onClick={() => navigate(`/project/${project?._id}`)}
        >
          <TableCell>
            <Typography sx={{ whiteSpace: "nowrap" }} variant="h6">
              {project.name}
            </Typography>
          </TableCell>
          <TableCell>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <Typography sx={{ whiteSpace: "nowrap" }}>
                {project.sourceLanguage._id}
              </Typography>
              <Box sx={{ mx: 1 }}>{">"}</Box>
              <Typography sx={{ whiteSpace: "nowrap" }}>
                {targetCodes.map((targetCode, index) => {
                  return (
                    <span key={index}>{` ${
                      index !== 0 ? ", " : " "
                    } ${targetCode}`}</span>
                  );
                })}
              </Typography>
            </Box>
          </TableCell>
          <TableCell align="right">
            <ProgressBar statuses={project.tasks} />
          </TableCell>
          <TableCell align="right">
            <Chip label={project.status.name} variant="contained" />
          </TableCell>
          <TableCell align="right">
            <Tooltip
              sx={{ ml: "auto" }}
              title={`${project?.owner?.name?.first} ${project?.owner?.name?.last}`}
            >
              <Avatar
                alt={`${project?.owner?.name?.first} ${project?.owner?.name?.last}`}
                src={project?.owner?.photo}
              >
                {project?.owner?.name?.first.charAt(0)}
                {project?.owner?.name?.last.charAt(0)}
              </Avatar>
            </Tooltip>
          </TableCell>

          <TableCell align="right">
            <Typography sx={{ whiteSpace: "nowrap" }}>
              {moment(new Date(project?.created)).format("MMM Do YYYY, HH:MM")}
            </Typography>
          </TableCell>
        </TableRow>
      </React.Fragment>
    );
  }
}

function SkeletonRow() {
  const theme = useTheme();

  return (
    <React.Fragment>
      <TableRow
        sx={{
          "& > *": { borderBottom: "unset" },
          ":hover": {
            cursor: "pointer",
            bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
          },
        }}
      >
        <TableCell component="th" scope="row">
          <Skeleton animation="wave" variant="text" sx={{ fontSize: "20px" }} />
        </TableCell>
        <TableCell component="th" scope="row">
          <Skeleton animation="wave" variant="text" />
        </TableCell>
        <TableCell align="right">
          <Skeleton animation="wave" />
        </TableCell>
        <TableCell align="right">
          <Skeleton animation="wave" />
        </TableCell>
        <TableCell align="right">
          <Skeleton
            sx={{ ml: "auto" }}
            animation="wave"
            variant="circular"
            width={40}
            height={40}
          />
        </TableCell>
        <TableCell align="right">
          <Skeleton animation="wave" />
        </TableCell>
      </TableRow>
    </React.Fragment>
  );
}

export default function ProjectsTable(props) {
  const [projects, setProjects] = React.useState([]);

  React.useEffect(() => {
    if (props.projects?.length > 0) {
      setProjects(props.projects);
    } else setProjects([]);
  }, [props.projects]);

  if (props.isLoading) {
    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Language Pairs</TableCell>
              <TableCell align="right">Progress</TableCell>
              <TableCell align="right">Status</TableCell>
              <TableCell align="right">Creator</TableCell>
              <TableCell align="right">Created</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonRow key={index} />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  if (!props.isLoading) {
    if (props?.projects?.length > 0) {
      return (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  Language Pairs
                </TableCell>
                <TableCell align="right">Progress</TableCell>
                <TableCell align="right">Status</TableCell>
                <TableCell align="right">Creator</TableCell>
                <TableCell align="right">Created</TableCell>
                {/* <TableCell align="right">Settings</TableCell> */}
              </TableRow>
            </TableHead>
            <TableBody>
              {projects?.map((project) => (
                <Row key={project._id} project={project} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      );
    } else {
      return (
        <Box sx={{ textAlign: "center", mt: 12 }}>
          <img
            alt="Locaitra bird symbol"
            style={{ width: "100px" }}
            src="https://storage.googleapis.com/lochere_bucket/locaitra_bird.png"
          />
          <Typography variant="h6" color="text.secondary" sx={{ mt: 3 }}>
            No projects found
          </Typography>
        </Box>
      );
    }
  }
}
