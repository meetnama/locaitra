import * as React from "react";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import {
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Select,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useCompany, useProfile } from "../../../Logic/queries";

export default function Permissions(props) {
  const queyClient = useQueryClient();
  const { data: company } = useCompany();
  const { data: profile } = useProfile();

  const [open, setOpen] = React.useState(false);
  const [permissions, setPermissions] = React.useState([]);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [isPMHead, setIsPMHead] = React.useState(false);
  const [role, setRole] = React.useState("");

  const formatPermissions = (permissions) => {
    let onlyPermissions = permissions;
    delete onlyPermissions._id;
    delete onlyPermissions.company;
    delete onlyPermissions.__v;
    delete onlyPermissions.isAdmin;
    delete onlyPermissions.isPMHead;
    delete onlyPermissions.role;
    delete onlyPermissions.profile;

    if (company?._id === import.meta.env.VITE_LOCHERE_ID) {
      delete onlyPermissions.Projects;
    } else {
      delete onlyPermissions.Assignments;
    }

    let formattedPermissions = Object.entries(onlyPermissions).map(
      ([key, value]) => ({
        ...value,
        name: key,
      })
    );
    return formattedPermissions;
  };

  React.useEffect(() => {
    if (props.permissions) {
      setIsAdmin(props.permissions?.isAdmin);
      setIsPMHead(props.permissions?.isPMHead);
      setRole(props.permissions?.role);
      setPermissions(formatPermissions({ ...props.permissions }));
    }
  }, [props.permissions, props.isNew]);

  const showOwnedOption = (optionName) => {
    if (optionName === "Projects") {
      return true;
    } else return false;
  };

  const permissionSelect = (can, name, property) => {
    return (
      <Select
        variant="standard"
        size="small"
        value={can}
        onChange={(event) => {
          const value = event.target.value;
          setPermissions((prevState) => {
            const newState = [...prevState];
            const index = newState.findIndex((item) => item.name === name);
            newState[index][property] = value;
            if (value === "None") {
              newState[index]["canEdit"] = false;
              newState[index]["canDelete"] = false;
            }
            return newState;
          });
        }}
      >
        <MenuItem value="Everything">Everything</MenuItem>
        {showOwnedOption(name) && <MenuItem value="Owned">Owned</MenuItem>}
        <MenuItem value="None">None</MenuItem>
      </Select>
    );
  };

  const permissionSwitch = (can, name, property) => {
    let currentPermissions = permissions;
    const currentIndex = currentPermissions.findIndex(
      (item) => item.name === name
    );
    let visability = currentPermissions[currentIndex]["canView"];

    let disableSwitch = () => {
      if (visability === "None") {
        return true;
      }

      if (name === "Payments" && property === "canDelete") {
        return true;
      }
    };

    return (
      <Switch
        checked={can}
        onChange={(event) => {
          setPermissions((prevState) => {
            const newState = [...prevState];
            const index = newState.findIndex((item) => item.name === name);
            newState[index][property] = event.target.checked;
            return newState;
          });
        }}
        disabled={disableSwitch()}
      />
    );
  };

  const handleSave = async () => {
    let permissionArray = permissions.map((permission) => {
      if (isAdmin) {
        return {
          [permission.name]: {
            canView: "Everything",
            canEdit: true,
            canDelete: true,
          },
        };
      } else {
        return {
          [permission.name]: {
            canView: permission.canView,
            canEdit: permission.canEdit,
            canDelete: permission.canDelete,
          },
        };
      }
    });

    let permissionObject = Object.fromEntries(
      permissionArray.map(Object.entries).flat()
    );

    permissionObject.company = company?._id;
    permissionObject.profile = profile?._id;
    permissionObject._id = props.permissions._id;
    permissionObject.isAdmin = isAdmin;
    permissionObject.isPMHead = isPMHead;
    permissionObject.role = role;

    if (props.isInvite) {
      let permissionData = permissionObject;
      delete permissionData.company;
      props.handlePermission(props.member.email, permissionData);

      return setOpen(false);
    } else {
      await axios
        .put("/api/members/permission", permissionObject)
        .then((res) => {
          if (res.status === 200) {
            queyClient.invalidateQueries("members");
            setOpen(false);
          }
        });
    }
  };

  return (
    <div>
      <Button
        onClick={() => setOpen(true)}
        variant="outlined"
        disabled={props.disabled}
      >
        Permissions
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>
          Permissions:
          {props.name}
        </DialogTitle>
        <DialogContent>
          <TextField
            variant="outlined"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            fullWidth
            label="Role"
            sx={{ mt: 2 }}
          />
          <Paper
            variant="outlined"
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              py: 1,
              px: 2,
              mt: 2,
            }}
          >
            <Typography>Is admin</Typography>
            <Switch
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
            />
          </Paper>
          {company?._id === import.meta.env.VITE_LOCHERE_ID && (
            <Paper
              variant="outlined"
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                py: 1,
                px: 2,
                mt: 2,
              }}
            >
              <Typography>Is PM head</Typography>
              <Switch
                checked={isPMHead}
                onChange={(e) => setIsPMHead(e.target.checked)}
              />
            </Paper>
          )}
          {!isAdmin && (
            <TableContainer component={Paper} sx={{ mt: 3 }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Section</TableCell>
                    <TableCell align="right">View</TableCell>
                    <TableCell align="right">Edit</TableCell>
                    <TableCell align="right">Delete</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {permissions?.map((row) => (
                    <TableRow
                      key={row.name}
                      sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                    >
                      <TableCell component="th" scope="row">
                        <Typography fontWeight="bold">{row.name}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        {permissionSelect(row.canView, row.name, "canView")}
                      </TableCell>
                      <TableCell align="right">
                        {permissionSwitch(row.canEdit, row.name, "canEdit")}
                      </TableCell>
                      <TableCell align="right">
                        {permissionSwitch(row.canDelete, row.name, "canDelete")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={props.disabled}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
