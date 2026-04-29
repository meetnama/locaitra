import React, { useState, useEffect } from "react";
import {
  Typography,
  Box,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Divider,
  Paper,
  Link,
} from "@mui/material";
import axios from "axios";
import { useParams } from "react-router-dom";
import BasicSelect from "../../Kit/BasicSelect";
import DatePicker from "../../Kit/DatePicker";
import Preview from "./Preview";
import { useCompany, useMember, useProfile } from "../../../Logic/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const invoiceStatuses = [
  { name: "Issued", _id: "Issued" },
  { name: "Paid", _id: "Paid" },
  { name: "Unpaid", _id: "Unpaid" },
];

export default function Payment(props) {
  const params = useParams();
  const queryClient = useQueryClient();

  const { data: company } = useCompany();
  const { data: member } = useMember();
  const { data: profile } = useProfile();

  const [total, setTotal] = useState("");
  const [mother_companyEdit, setMother_companyEdit] = useState(false);
  const [isMother_CompanyAdmin, setIsMother_CompanyAdmin] = useState(false);

  useEffect(() => {
    let isMother_Company = company?._id === import.meta.env.VITE_LOCHERE_ID;
    let canEdit =
      member?.permission?.isAdmin ||
      company?.owner?.profile === profile?._id ||
      member?.permission?.Payments?.canEdit;
    let isAdminLH =
      member?.permission?.isAdmin || company?.owner?.profile === profile?._id;

    if (isMother_Company) {
      setIsMother_CompanyAdmin(isAdminLH);

      if (canEdit) {
        return setMother_companyEdit(true);
      } else return setMother_companyEdit(false);
    }
  }, [member, company, profile]);

  const { data: invoice } = useQuery(
    ["invoice", params.paymentID],
    async () => {
      let response = await axios.get("/api/invoices", {
        params: {
          _id: params.paymentID,
        },
      });

      if (response.status === 200) {
        let subtotalAmount = 0;

        response.data[0].items.map((item) => {
          return (subtotalAmount += item.rate * item.quantity);
        });

        setTotal(subtotalAmount);

        return { ...invoice, ...response.data[0] };
      } else return invoice;
    },
    {
      defaultValue: {
        reference: "",
      },
    }
  );

  const handleStatusChange = async (e) => {
    let updatedInvoice = invoice;
    updatedInvoice.status = e._id;

    let results = await axios.put("/api/invoices", updatedInvoice);

    if (results.status === 200) {
      queryClient.invalidateQueries(["invoices"]);
      queryClient.setQueryData(["snackbar"], {
        open: true,
        msg: "Invoice updated successfully",
        severity: "success",
      });
    } else {
      queryClient.setQueryData(["snackbar"], {
        open: true,
        msg: "Error updating invoice",
        severity: "error",
      });
    }
  };

  if (invoice && company) {
    return (
      <div>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h4" fontWeight="bold">
            Payment
          </Typography>

          <Box display="flex">
            <>
              <Preview invoiceId={invoice._id} />
            </>
          </Box>
        </Box>

        <Divider sx={{ my: 3 }} />

        <Box display="flex" justifyContent="space-between">
          <Box sx={{ width: "70%" }}>
            <Typography fontWeight="bold" variant="h6">
              LOC<span style={{ color: "#3daba6" }}>AI</span>TRA
            </Typography>
            <Typography>12 Rio Grande Dr St</Typography>
            <Typography>Charles MO, 63303</Typography>
            <Typography>+1 636 487 4282</Typography>

            <Box sx={{ mt: 6 }}>
              <Typography fontWeight="bold">BILLED TO</Typography>

              <Typography>
                {isMother_CompanyAdmin ? (
                  <Link href={`/clients/${invoice?.company?._id}`}>
                    {invoice?.company?.name}
                  </Link>
                ) : (
                  invoice?.company?.name
                )}
              </Typography>
              <Typography>{invoice?.company?.invoicingEmail}</Typography>
              <Typography>
                {invoice?.company?.phone ? `+${invoice?.company?.phone}` : ""}
              </Typography>
              <Typography>
                {invoice?.company?.address}
                {invoice?.company?.address && invoice?.company?.apt ? ", " : ""}
                {invoice?.company?.apt && `Apt ${invoice?.company?.apt}`}
              </Typography>
              <Typography>
                {invoice?.company?.postalCode
                  ? `${invoice?.company?.postalCode} `
                  : ""}
                {invoice?.company?.city ? `${invoice?.company?.city}, ` : ""}{" "}
                {invoice?.company?.country?.label || ""}
              </Typography>
            </Box>

            {invoice.resource && (
              <Box sx={{ mt: 6 }}>
                <Typography fontWeight="bold">RECIPIENT</Typography>

                <Typography>
                  {invoice.resource?.name?.first +
                    " " +
                    invoice.resource?.name?.last}
                </Typography>
                <Typography>{invoice.resource?.email}</Typography>
                <Typography>{invoice.resource?.phone}</Typography>
                <Typography>{invoice.resource?.address || ""}</Typography>
                <Typography>{`${invoice.resource?.city || ""}${
                  invoice.resource?.city ? ", " : ""
                } ${invoice.resource?.country?.label}`}</Typography>
              </Box>
            )}
          </Box>

          <Box sx={{ width: "30%" }}>
            <BasicSelect
              disableClearable={true}
              default={
                invoice?.status
                  ? { name: invoice.status, _id: invoice.status }
                  : null
              }
              label="Status"
              list={invoiceStatuses}
              variant="outlined"
              size="small"
              disabled={mother_companyEdit ? false : true}
              selected={(e) => handleStatusChange(e)}
            />
            <Box sx={{ mt: 2 }}>
              <DatePicker
                label={"Issue Date"}
                value={invoice.issuedAt}
                disabled
              />
            </Box>

            <Box sx={{ mt: 2 }}>
              <TextField
                label={`${invoice.invoiceType} Reference`}
                type="text"
                size="small"
                variant="outlined"
                value={invoice.reference}
                fullWidth
              />
            </Box>
          </Box>
        </Box>

        <Divider sx={{ my: 3 }} />

        <Typography variant="h6">
          <b>Project: </b>
          {invoice?.project?.name}
        </Typography>

        <Paper sx={{ mt: 3 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Pair</TableCell>
                <TableCell>Service</TableCell>
                <TableCell>Word count</TableCell>
                <TableCell>Rate</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice?.items?.map((item) => (
                <TableRow key={item._id}>
                  <TableCell>
                    {`${item?.source?.name} > ${item.target?.name}`}
                  </TableCell>
                  <TableCell>{item.service}</TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell>${item.rate.toFixed(2)}</TableCell>
                  <TableCell align="right">
                    $ {(item.rate * item.quantity).toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>

        <Box display="flex" justifyContent="space-between" sx={{ mt: 10 }}>
          <Box
            display="flex"
            justifyContent={"space-between"}
            sx={{ ml: "auto" }}
          >
            <Typography variant="h6" sx={{ mr: 2 }}>
              Total
            </Typography>

            <Typography variant="h4" fontWeight="bold">
              $ {Number(total).toFixed(2)} USD
            </Typography>
          </Box>
        </Box>
      </div>
    );
  } else return;
}
