import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  Button,
  DialogActions,
  Typography,
} from "@mui/material";
import jsPDF from "jspdf";
import "jspdf-autotable";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import moment from "moment";

const Preview = ({ invoiceId, disabled }) => {
  const [open, setOpen] = useState(false);
  const [pdf, setPdf] = useState(null);

  const {
    data: invoice,
    isSuccess,
    isLoading,
    isError,
  } = useQuery(
    ["invoice-preview", invoiceId],
    async () => {
      return await axios
        .get("/api/invoices", {
          params: {
            _id: invoiceId,
          },
        })
        .then((res) => res?.data[0]);
    },
    {
      enabled: !!invoiceId,
    }
  );

  useEffect(() => {
    if (!isError && isSuccess) {
      generatePDF();
    }
  }, [invoice, isSuccess, isError]);

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  function generatePDF() {
    const doc = new jsPDF("p", "pt", "a4");

    var img = new Image();
    img.crossOrigin = ""; // for demo as we are at different origin than image
    img.src = "https://i.imgur.com/LIZgiNk.jpeg";

    img.onload = function () {
      // Set up the top section
      if (invoice?.company) {
        doc.addImage(this, 43, 20);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text("LOCAITRA", 43, 80);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text("12 Rio Grande Dr St", 43, 95);
        doc.text("Charles MO, 63303", 43, 110);
        doc.text("+1 636 487 4282", 43, 125);
      }

      // Set client section
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text("BILLED TO", 43, 150);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(1);
      doc.setFontSize(12);
      doc.text(invoice.company?.name, 43, 165);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(
        `${invoice.company?.address || ""}${
          invoice.company?.address && invoice.company?.apt ? ", " : ""
        }${invoice.company?.apt ? `Apt ${invoice.company?.apt}` : ""}`,
        43,
        180
      );
      doc.text(
        `${invoice.company?.postalCode || ""} ${
          invoice.company?.city ? `${invoice.company?.city},` : ""
        } ${invoice.company?.country.label || ""}`,
        43,
        195
      );
      doc.text(
        `${invoice.company?.phone ? `+${invoice.company?.phone}` : ""}`,
        43,
        210
      );

      doc.text(`Project: ${invoice.project.name}`, 43, 250);

      // Set up the right section
      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Reference: ${invoice?.reference}`, 400, 80);
      doc.text(
        `Issue Date: ${moment(invoice?.issueDate).format("MMMM Do YYYY")}`,
        400,
        95
      );
      doc.text(`Invoice status: ${invoice?.status}`, 400, 110);

      // Set up the item table
      const items = invoice.items || [];
      const tableColumn = ["Pair", "Service", "Word count", "Rate", "Amount"];
      const tableRows = items.map((item) => [
        `${item?.source?.name} > ${item.target?.name}`,
        item.service,
        item.quantity,
        `$${item.rate.toFixed(2)}`,
        `$${(item.quantity * item.rate).toFixed(2)}`,
      ]);

      doc.autoTable({
        startY: 260,
        head: [tableColumn],
        body: tableRows,
        styles: {
          font: "helvetica",
          fontSize: 10,
          cellPadding: 5,
          lineColor: "#FFFFFF",
          lineWidth: 0.5,
          fillColor: "#FFFFFF",
        },
        headStyles: {
          fillColor: "#eeeeee",
          textColor: "#333333",
          fontStyle: "bold",
        },
        columnStyles: {
          0: { halign: "left" },
          1: { halign: "right" },
          2: { halign: "right" },
          3: { halign: "right" },
          4: { halign: "right" },
        },
      });

      // Get the end Y position of the table
      const tableEndY = doc.autoTableEndPosY();

      // Set up the notes section
      if (invoice.note?.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.text("NOTES", 43, tableEndY + 40);
        doc.setFont("helvetica", "normal");

        const lines = doc.splitTextToSize(invoice.note, 300); // 524 is the width of the text area
        lines.forEach((line, index) => {
          doc.text(line, 43, tableEndY + 55 + index * 15); // 15 is the line height
        });
      }

      // Set up the bottom section
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(
        `Total: ${Number(invoice.amount).toFixed(2)} USD`,
        400,
        tableEndY + 40
      );

      setPdf(doc.output("blob"));
    };
  }

  const handleDownload = () => {
    const url = window.URL.createObjectURL(pdf);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${invoice.company.name}_${invoice.reference}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (isLoading) {
    return <Typography>Loading receipt data...</Typography>;
  }
  if (isError) {
    return <Typography>Error loading receipt data!</Typography>;
  }

  return (
    <>
      <Button variant="outlined" onClick={handleClickOpen} disabled={disabled}>
        Preview
      </Button>
      <Dialog maxWidth="md" fullWidth open={open} onClose={handleClose}>
        <DialogTitle>Preview</DialogTitle>
        <DialogContent>
          {pdf && (
            <embed
              src={`${URL.createObjectURL(pdf)}#toolbar=0`}
              type="application/pdf"
              width="100%"
              height="700px"
              style={{ objectFit: "fill" }}
              toolbar="0"
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={(_) => handleDownload()}>
            Download
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default Preview;
