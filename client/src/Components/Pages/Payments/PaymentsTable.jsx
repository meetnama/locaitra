import React, { useState, useEffect } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Paper, Chip } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import moment from "moment";
import { useCompany } from "../../../Logic/queries";

function Row(props) {
  const { invoice } = props;
  const navigate = useNavigate();
  const theme = useTheme();

  const { data: company } = useCompany();

  const [isMother_Company, setIsMother_Company] = useState();

  useEffect(() => {
    if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
      return setIsMother_Company(true);
    } else return setIsMother_Company(false);
  }, [company]);

  if (Object.keys(invoice).length > 0) {
    return (
      <React.Fragment>
        <TableRow
          sx={{
            ":hover": {
              cursor: "pointer",
              bgcolor: `var(--tree-view-bg-color, ${theme.palette.action.selected})`,
            },
          }}
          onClick={() => navigate(`/payment/${invoice._id}`)}
        >
          {isMother_Company && (
            <TableCell align="left">{invoice.company.name}</TableCell>
          )}
          <TableCell component="th" scope="row" sx={{ whiteSpace: "nowrap" }}>
            {invoice.project?.name}
          </TableCell>
          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
            {moment(invoice.issuedAt).format("MMM Do YYYY")}
          </TableCell>
          <TableCell align="right">${invoice.amount.toFixed(2)}</TableCell>
          <TableCell align="right">
            <Chip label={invoice.status} variant="contained" />
          </TableCell>
        </TableRow>
      </React.Fragment>
    );
  }
}

export default function PaymentsTable(props) {
  const [invoices, setInvoices] = React.useState([]);

  const { data: company } = useCompany();

  const [isMother_Company, setIsMother_Company] = useState();

  useEffect(() => {
    if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
      return setIsMother_Company(true);
    } else return setIsMother_Company(false);
  }, [company]);

  React.useEffect(() => {
    if (props.invoices?.length > 0) {
      setInvoices(props.invoices);
    } else setInvoices([]);
  }, [props.invoices]);

  return (
    <TableContainer component={Paper}>
      <Table aria-label="collapsible table">
        <TableHead>
          <TableRow>
            {isMother_Company && <TableCell>Client</TableCell>}
            <TableCell>Project</TableCell>
            <TableCell align="right">Issued</TableCell>
            <TableCell align="right">Amount</TableCell>
            <TableCell align="right">Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {invoices.length > 0 &&
            invoices.map((invoice) => (
              <Row key={invoice._id} invoice={invoice} />
            ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
