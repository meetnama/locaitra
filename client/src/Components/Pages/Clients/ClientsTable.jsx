import * as React from "react";
import Box from "@mui/material/Box";
import { DataGrid } from "@mui/x-data-grid";
import { Link } from "@mui/material";

const columns = [
  {
    field: "name",
    headerName: "Name",
    width: 250,
    renderCell: (params) => {
      // Use renderCell
      return (
        <Link sx={{ fontWeight: "bold" }} href={`/clients/${params.row.id}`}>
          {params.value}
        </Link>
      );
    },
  },
  {
    field: "email",
    headerName: "Email",
    width: 250,
  },
  {
    field: "ownerName",
    headerName: "Owner",
    width: 150,
  },
  {
    field: "ownerEmail",
    headerName: "Owner Email",
    width: 250,
  },
  {
    field: "createdAt",
    headerName: "Created",
    width: 160,
  },
];

export default function ClientsTable({ clients, isClientsLoading }) {
  return (
    <Box sx={{ width: "100%" }}>
      {isClientsLoading && "loading data..."}
      <DataGrid
        loading={isClientsLoading}
        rows={clients}
        columns={columns}
        initialState={{
          pagination: {
            paginationModel: {
              pageSize: 20,
            },
          },
        }}
        pageSizeOptions={[10, 20, 30]}
        disableRowSelectionOnClick
      />
    </Box>
  );
}
