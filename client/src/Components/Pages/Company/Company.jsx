import React, { useState, useEffect } from "react";
import {
  Box,
  TextField,
  Container,
  Button,
  CircularProgress,
  Alert,
  Typography,
  Autocomplete,
  Stack,
  Chip,
} from "@mui/material";
import CountrySelect from "../../Kit/CountrySelect";
import axios from "axios";
import Snackbar from "@mui/material/Snackbar";
import usStates from "../../../resources/us-states.json";
import { useCompany, useMember } from "../../../Logic/queries";
import { useQueryClient } from "@tanstack/react-query";
import UploadTMX from "./UploadTMX";
import UploadTBX from "./UploadTBX";
import { Navigate, useNavigate } from "react-router-dom";

const initialCompanyState = {
  name: "",
  email: "",
  website: "",
  address: "",
  city: "",
  apt: "",
  country: false,
  phone: "",
  postalCode: "",
  state: "",
  addNameWithLogo: false,
  currency: "USD",
};

export default function Company(props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: companyData, isLoading: isCompanyLoading } = useCompany();
  const { data: member, isLoading: isMemberLoading } = useMember();

  const [company, setCompany] = useState(initialCompanyState);
  const [initialCompany, setInitialCompany] = useState(null);
  const [saveStatus, setSaveStatus] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [snackbarOpen, setSnackBarOpen] = useState(false);
  const [view, setView] = useState("profile");
  const [isAllowed, setIsAllowed] = useState(null);

  useEffect(() => {
    setCompany({ ...company, ...companyData });
    setInitialCompany({ ...company, ...companyData });
  }, [companyData]);

  useEffect(() => {
    if (JSON.stringify(company) !== JSON.stringify(initialCompany)) {
      setSaveStatus(false);
    } else {
      setSaveStatus(true);
    }
  }, [initialCompany, company]);

  useEffect(() => {
    if (member && company) {
      if (member?.profileID && company?.owner?.profile) {
        if (
          member.profileID === company.owner?.profile ||
          member.permission?.isAdmin
        ) {
          setIsAllowed("yes");
        } else {
          setIsAllowed("no");
        }
      }
    }
  }, [member, company]);

  const handleSubmit = async () => {
    setIsLoading(true);

    try {
      await axios
        .post("/api/companies/update", {
          companyID: companyData._id,
          company: company,
        })
        .then(async (res) => {
          if (res.status === 200) {
            if (company.stepperCompleted) {
              setSnackBarOpen(true);
              setIsLoading(false);
              queryClient.invalidateQueries(["company"]);
            } else if (!company?.stepperCompleted) {
              await axios
                .put("/api/companies/stepper_completed", {
                  companyId: company?._id,
                })
                .then(async (steppterResponse) => {
                  if (steppterResponse.status === 200) {
                    queryClient.invalidateQueries(["company"]);
                    return navigate("/projects");
                  }
                });
            }
          }
        });
    } catch (error) {
      console.error("Error updating company:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSnackBarClose = (event, reason) => {
    if (reason === "clickaway") {
      return;
    }

    setSnackBarOpen(false);
  };

  if (isCompanyLoading || isMemberLoading || isAllowed === null) {
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        mt: 20,
      }}
    >
      <CircularProgress />
    </Box>;
  }

  if (isAllowed === "no") {
    return <Navigate to="/not_authorized" replace={true} />; // Use Navigate component
  }

  return (
    <div>
      {!props.welcome && (
        <>
          <Box
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Typography variant="h4" fontWeight="bold" sx={{ mb: 3 }}>
              Company
            </Typography>
          </Box>
        </>
      )}

      {!props.welcome && (
        <Stack direction="row" spacing={1}>
          <Chip
            label="Profile"
            variant={view === "profile" ? "contained" : "outlined"}
            sx={{ cursor: "pointer" }}
            onClick={() => setView("profile")}
          />
          <Chip
            label="Translation Memories"
            variant={view === "tmx" ? "contained" : "outlined"}
            sx={{ cursor: "pointer" }}
            onClick={() => setView("tmx")}
          />
          <Chip
            label="Glossaries"
            variant={view === "glossaries" ? "contained" : "outlined"}
            sx={{ cursor: "pointer" }}
            onClick={() => setView("glossaries")}
          />
        </Stack>
      )}

      {view === "profile" && (
        <Container maxWidth="sm" sx={{ mt: 4 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
          >
            <Box mt={2} display="flex">
              <TextField
                required
                variant="outlined"
                fullWidth
                type="text"
                label="Company name"
                value={company?.name}
                onChange={(v) =>
                  setCompany({ ...company, name: v.target.value })
                }
              />
            </Box>

            <Box display="flex" sx={{ mt: 2 }}>
              <Box sx={{ width: "100%" }}>
                <TextField
                  variant="outlined"
                  fullWidth
                  type="url"
                  label="Website"
                  placeholder="https://example.com"
                  required
                  value={company?.website}
                  onChange={(v) =>
                    setCompany({ ...company, website: v.target.value })
                  }
                  size="small"
                />
              </Box>
            </Box>

            <Box mt="16px">
              <TextField
                variant="outlined"
                fullWidth
                type="text"
                label="Street address"
                value={company?.address}
                onChange={(v) =>
                  setCompany({ ...company, address: v.target.value })
                }
                size="small"
              />
            </Box>

            <Box mt="16px" display="flex" gap="16px">
              <TextField
                variant="outlined"
                fullWidth
                type="text"
                label="Apt, suite, bldg, c/o"
                value={company?.apt}
                onChange={(v) =>
                  setCompany({ ...company, apt: v.target.value })
                }
                size="small"
              />
              <TextField
                variant="outlined"
                fullWidth
                type="text"
                label="City"
                value={company?.city}
                onChange={(v) =>
                  setCompany({ ...company, city: v.target.value })
                }
                size="small"
              />

              <TextField
                variant="outlined"
                fullWidth
                type="text"
                label="Postal Code"
                value={company?.postalCode}
                onChange={(v) =>
                  setCompany({ ...company, postalCode: v.target.value })
                }
                size="small"
              />
            </Box>

            <Box
              mt="16px"
              sx={company?.country?.code === "US" ? { display: "flex" } : {}}
            >
              <CountrySelect
                required={false}
                default={company?.country}
                selected={(v) => setCompany({ ...company, country: v })}
                size="small"
              />
              {company?.country?.code === "US" && (
                <Autocomplete
                  size="small"
                  fullWidth
                  disablePortal
                  id="combo-box-demo"
                  options={usStates}
                  renderInput={(params) => (
                    <TextField {...params} label="State" />
                  )}
                  getOptionLabel={(option) => option?.name || ""}
                  isOptionEqualToValue={(option, value) =>
                    option.abbreviation === value?.abbreviation
                  }
                  sx={{ ml: 2 }}
                  onChange={(event, newValue) => {
                    setCompany({ ...company, state: newValue });
                  }}
                  value={company.state || {}}
                />
              )}
            </Box>

            <Box mt="16px">
              <TextField
                variant="outlined"
                fullWidth
                type="number"
                label="Phone Number"
                value={company?.phone || ""}
                onChange={(v) =>
                  v.target.value >= 0 &&
                  setCompany({ ...company, phone: v.target.value })
                }
                size="small"
              />
            </Box>

            <Box sx={{ mt: 3, display: "flex", justifyContent: "right" }}>
              <Button
                variant="contained"
                color="primary"
                disabled={saveStatus}
                type="submit"
                fullWidth
                // onClick={handleSubmit}
              >
                {!isLoading ? "Save" : <CircularProgress size={22} />}
              </Button>
            </Box>
          </form>
        </Container>
      )}

      {view === "tmx" && (
        <UploadTMX companyId={company._id} list={company.translationMemories} />
      )}
      {view === "glossaries" && (
        <UploadTBX companyId={company._id} list={company.glossaries} />
      )}
      {/* {view === "tbx" && <Upload companyId={company._id} uploadType={"tbx"} />} */}

      <Snackbar
        open={snackbarOpen}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        autoHideDuration={3000}
        onClose={handleSnackBarClose}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={handleSnackBarClose}
        >
          Company Profile Updated
        </Alert>
      </Snackbar>
    </div>
  );
}
