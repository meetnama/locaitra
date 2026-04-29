import React, { useState } from "react";
import axios from "axios";
import {
  Typography,
  Box,
  IconButton,
  Tooltip,
  Stack,
  Chip,
} from "@mui/material";
import PaymentsTable from "./PaymentsTable";
import { useCompany, useMember, useProfile } from "../../../Logic/queries";
import { useQuery } from "@tanstack/react-query";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import csvDownload from "json-to-csv-export";
import PaymentsIcon from "@mui/icons-material/Payments";
import { useNavigate } from "react-router-dom";
import moment from "moment";

export default function Payments() {
  const navigate = useNavigate();

  const { data: company } = useCompany();
  const { data: member } = useMember();
  const { data: profile } = useProfile();

  const [paymentsStatus, setPaymentsStatus] = useState("Issued");

  let isOwner = company?.owner?.profile === profile?._id;
  let canView = member?.permission?.Finance?.canView || isOwner;

  let invoicesQuery = () => {
    if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
      return {
        params: {
          status: paymentsStatus,
          company: { $ne: import.meta.env.VITE_LOCHERE_ID },
        },
      };
    } else if (canView || isOwner) {
      return {
        params: {
          company: company?._id,
          status: paymentsStatus,
        },
      };
    } else return { params: { company: "64402519c5a2362711116bf6" } };
  };

  const { data: invoices, isSuccess } = useQuery(
    ["invoices", paymentsStatus],
    async () =>
      await axios.get("/api/invoices", invoicesQuery()).then((res) => res.data),
    {
      enabled: !!company?._id,
    }
  );

  let exportData = invoices?.map((invoice) => {
    return {
      project: invoice?.project?.name,
      source: invoice?.project?.sourceLanguage.name,
      target: invoice?.project?.targetLanguages.map((lang) => lang.name),
      service: invoice?.project?.service,
      wordcount: invoice?.project?.volume,
      status: invoice?.status,
      issueDate: moment(invoice?.issuedAt).format("MMMM Do YYYY"),
      amount: invoice?.amount,
    };
  });

  const invoicesDataToConvert = {
    data: exportData,
    filename: `${company?.name} - Invoices`,
    delimiter: ",",
    headers: [
      "Project",
      "Source",
      "Target",
      "Service",
      "Wordcount",
      "Status",
      "Issue Date",
      "Amount",
    ],
  };

  if (member?.permission?.Payments?.canView === "None") {
    return navigate("/not_authorized");
  }

  return (
    <div>
      <Box
        sx={{
          mb: 3,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h4" fontWeight="bold">
          Payments
        </Typography>
        {invoices?.length > 0 && (
          <Tooltip title="Export">
            <IconButton
              color="secondary"
              aria-label="export clients"
              onClick={() => csvDownload(invoicesDataToConvert)}
            >
              <FileDownloadIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
        <Chip
          label="Issued"
          variant={paymentsStatus === "Issued" ? "contained" : "outlined"}
          onClick={() => {
            setPaymentsStatus("Issued");
          }}
        />
        <Chip
          label="Unpaid"
          variant={paymentsStatus === "Unpaid" ? "contained" : "outlined"}
          onClick={() => {
            setPaymentsStatus("Unpaid");
          }}
        />
        <Chip
          label="Paid"
          variant={paymentsStatus === "Paid" ? "contained" : "outlined"}
          onClick={() => {
            setPaymentsStatus("Paid");
          }}
        />
      </Stack>

      {isSuccess && invoices?.length > 0 ? (
        <PaymentsTable invoices={invoices} />
      ) : (
        <Box sx={{ textAlign: "center" }}>
          <PaymentsIcon
            sx={{ fontSize: 100, mb: 1, mt: 5, color: "text.secondary" }}
          />
          <Typography variant="h6" color="text.secondary">
            No receipts found
          </Typography>
        </Box>
      )}
    </div>
  );
}
