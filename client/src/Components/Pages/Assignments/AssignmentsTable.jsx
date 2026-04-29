import React, { useEffect, useState } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Typography, Paper, Chip, Avatar, Tooltip } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import useScreenWidth from "../../../utils/useScreenWidth";
import Timer from "./Timer";

function Row(props) {
  const screenWidth = useScreenWidth();
  const navigate = useNavigate();
  const theme = useTheme();

  const { request } = props;

  const [pair, setPair] = useState("");
  const [turnaroundTime, setTurnaroundTime] = useState(0);

  useEffect(() => {
    let source = request?.project?.sourceLanguage?._id;

    let target = request?.project?.targetLanguages
      .map((target) => {
        return target?._id;
      })
      .join(", ");

    setPair(`${source} > ${String(target)}`);

    let sourceFilesLength = request.project?.sourceFiles?.length - 1;
    let sourceFilesEstimate = 0;

    if (sourceFilesLength > 0) {
      sourceFilesEstimate = 10 * sourceFilesLength;
    }

    let estimatedTurnaround =
      request.project?.deliveryTime + sourceFilesEstimate;

    setTurnaroundTime(estimatedTurnaround);
  }, [request?.project]);

  if (Object.keys(request).length > 0) {
    return (
      <React.Fragment>
        <TableRow
          sx={{
            ":hover": {
              cursor: "pointer",
              bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
            },
          }}
          onClick={() => navigate(`/assignments/${request._id}`)}
        >
          {/* <TableCell component="th" scope="row">
            {request?.shortID}
          </TableCell> */}
          <TableCell component="th" scope="row">
            <Typography sx={{ whiteSpace: "nowrap" }}>
              {request?.project?.name}
            </Typography>
          </TableCell>
          {props?.isAdmin && (
            <TableCell component="th" scope="row">
              <Typography sx={{ whiteSpace: "nowrap" }}>
                {request.company.name}
              </Typography>
            </TableCell>
          )}
          <TableCell>
            {request?.assignee ? (
              <Tooltip
                title={`${request?.assignee?.name?.first} ${request?.assignee?.name?.last}`}
              >
                <Avatar
                  src={request?.assignee?.photo}
                  alt={`${request?.assignee?.name?.first} ${request?.assignee?.name?.last}`}
                >
                  {`${request?.assignee?.name?.first?.charAt(
                    0
                  )}${request?.assignee?.name?.last?.charAt(0)}`}
                </Avatar>
              </Tooltip>
            ) : (
              <Tooltip title="No assignee">
                <Avatar>
                  <PersonOffIcon />
                </Avatar>
              </Tooltip>
            )}
          </TableCell>
          {screenWidth > 1100 && (
            <TableCell component="th" scope="row" sx={{ whiteSpace: "nowrap" }}>
              {pair}
            </TableCell>
          )}

          <TableCell align="left">
            <Chip label={request.status} variant="contained" />
          </TableCell>

          <TableCell
            align="right"
            onClick={(e) => e.stopPropagation()}
            sx={{ width: 100 }}
          >
            <Timer
              startDate={request?.created}
              deliveryTime={turnaroundTime}
              endDate={request?.project?.AITRAcompleted || ""}
            />
          </TableCell>
        </TableRow>
      </React.Fragment>
    );
  }
}

export default function AssignmentsTable(props) {
  const screenWidth = useScreenWidth();

  const [requests, setRequests] = React.useState([]);

  React.useEffect(() => {
    if (props.requests?.length > 0) {
      setRequests(props.requests);
    } else setRequests([]);
  }, [props.requests]);

  return (
    <TableContainer component={Paper}>
      <Table aria-label="collapsible table">
        <TableHead>
          <TableRow>
            {/* <TableCell>ID</TableCell> */}
            <TableCell>Project</TableCell>
            {props.isAdmin && <TableCell>Company</TableCell>}
            <TableCell>Assignee</TableCell>
            {screenWidth > 1100 && <TableCell>Pairs</TableCell>}
            <TableCell align="left">Status</TableCell>
            <TableCell align="right">SLA</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {requests.length > 0 &&
            requests.map((request, index) => (
              <Row key={index} request={request} isAdmin={props.isAdmin} />
            ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
