import {
  Avatar,
  Box,
  Button,
  Paper,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useCompany, useProfile } from "../../Logic/queries";
import LinearProgress from "@mui/material/LinearProgress";
import { styled } from "@mui/material/styles";
import { useTheme } from "@emotion/react";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

const BorderLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: 10,
  borderRadius: 5,
  [`& .MuiLinearProgress-bar`]: {
    borderRadius: 5,
    backgroundColor: theme.palette.primary.main, // Use theme primary color
    transition: "width 0.5s ease-in-out", // Keep the transition
  },
  backgroundColor: theme.palette.grey[200],
}));

export default function WordsAI() {
  const queryClient = useQueryClient();

  const { data: company } = useCompany();
  const { data: profile } = useProfile();

  // Use a separate query to fetch upgradeRequested
  const { data: upgradeRequested } = useQuery(
    ["company", "upgradeRequested"],
    async () => {
      if (!company) return; // Handle case where company data isn't available yet
      return company.contactSalesForCustomPlan?.upgradeRequested || false;
    },
    {
      enabled: !!company, // Only enable query when company data is available
    }
  );

  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const [anchorEl, setAnchorEl] = useState(null);

  const open = Boolean(anchorEl);

  const { data: wordcount, refetch: refetchWordcount } = useQuery(
    ["wordcount"],
    async () => {
      let results = await axios.get("/api/tasks/wordcount", {
        params: {
          companyId: company._id,
        },
      });

      return results.data;
    },
    {
      // staleTime: Infinity,
    }
  );

  const totalBalance = 10000;
  const progressWordcount = wordcount < 10000 ? wordcount : 10000;
  const progressPercentage = (progressWordcount / totalBalance) * 100;

  const handleClick = (event) => {
    refetchWordcount();
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleUpgrade = async () => {
    let updatedCompany = company;
    company.contactSalesForCustomPlan = {
      upgradeRequested: true,
      createdAt: new Date().toISOString(),
      requesterProfile: profile._id,
      requester: profile.email,
    };

    let results = await axios.put("/api/companies", updatedCompany);

    await axios.post("/api/companies/notify_email", {
      subject: `New Upgrade Request from ${company.name}`,
      receiver: import.meta.env.VITE_SALES_EMAIL,
      template: "generic",
      emailBody: `<p>${profile.name.first} ${profile.name.last} has requested upgrade</p><p>Company: ${company.name}</p>`,
      url: `clients/${company._id}`,
    });

    if (results.status === 200) {
      queryClient.invalidateQueries(["company"]);
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        alignContent: "center",
        justifyContent: "center",
        justifyItems: "center",
      }}
    >
      <Tooltip title="AI Translated Word count">
        <Button
          sx={{
            alignItems: "center",
            display: "flex",
            mr: 1,
            py: 0.7,
            px: 1,
            color: "white",
            borderColor: darkMode ? "" : "white",
            ":hover": {
              borderColor: darkMode ? "" : "white",
            },
          }}
          size="small"
          onClick={handleClick}
          variant="outlined"
        >
          <Avatar
            sx={{
              width: 25,
              height: 25,
              backgroundColor: "white",
              textAlign: "center",
              display: "flex",
              justifyItems: "center",
              alignItems: "center",
              mr: 0.8,
            }}
          >
            <Typography sx={{ color: "#3daba6", fontWeight: "bold" }}>
              AI
            </Typography>
          </Avatar>
          <Typography>
            {wordcount === 0
              ? 10000
              : wordcount < 10000
              ? 10000 - wordcount
              : 0}
          </Typography>
        </Button>
      </Tooltip>

      <Popover
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <Box
          sx={{
            bgcolor: "background.paper",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            maxWidth: 450,
          }}
        >
          <Box
            sx={{
              bgcolor: "background.paper",
              p: 4,
            }}
          >
            <Typography
              variant="h5"
              fontWeight="bold"
              color="text.primary"
              mb={4}
            >
              <span style={{ color: "#3daba6", marginRight: 3 }}>AI</span>
              Word Balance
            </Typography>

            <Box mb={2}>
              <BorderLinearProgress
                size={10}
                variant="determinate"
                value={progressPercentage}
              />
            </Box>

            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
            >
              <Box textAlign="center">
                <Typography color="text.secondary">Used</Typography>
                <Typography variant="h6" fontWeight="bold" color="primary">
                  {wordcount < 10000 ? wordcount : 10000}
                </Typography>
              </Box>

              <Box textAlign="center">
                <Typography color="text.secondary">Remaining</Typography>
                <Typography variant="h6" fontWeight="bold" color="success.main">
                  {" "}
                  {/* Green color */}
                  {wordcount < 10000 ? 10000 - wordcount : 0}
                </Typography>
              </Box>

              <Box textAlign="center">
                <Typography color="text.secondary">Total</Typography>
                <Typography variant="h6" fontWeight="bold" color="text.primary">
                  {totalBalance}
                </Typography>
              </Box>
            </Box>

            <Box mt={1} pt={1} borderTop={1} borderColor="grey.500">
              <Typography
                variant="body1"
                color="text.secondary"
                textAlign="center"
              >
                You have used{" "}
                <span style={{ fontWeight: "bold" }}>
                  {progressPercentage.toFixed(1)}%
                </span>{" "}
                of your total{" "}
                <span style={{ color: "#3daba6", fontWeight: "bold" }}>AI</span>{" "}
                Word Balance
              </Typography>
            </Box>
          </Box>
        </Box>

        {wordcount > 8000 && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 1,
              px: 4,
              py: 3,
              maxWidth: 450,
              backgroundColor: darkMode ? "" : "grey.200",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <WarningAmberIcon color="warning" />
              <Typography sx={{ ml: 1 }} fontWeight="bold">
                {wordcount < 10000
                  ? "You're about to run out of balance!"
                  : `You've exceeded your balance by ${
                      wordcount - 10000
                    } words!`}
              </Typography>
            </Box>
            <Paper
              sx={{
                bgcolor: "background.paper",
                p: 2,
              }}
              elevation={0}
            >
              <Typography variant="body2" mb={1}>
                Additional words will be charged at:
              </Typography>
              <Typography variant="h6" fontWeight="bold">
                $0.01 per word
              </Typography>
            </Paper>

            {upgradeRequested ? (
              <Box sx={{ display: "flex", alignItems: "center", mt: 3 }}>
                <CheckCircleOutlineIcon color="success" sx={{ fontSize: 36 }} />
                <Typography sx={{ ml: 1 }} fontWeight="bold" variant="h6">
                  Your upgrade request has been sent. We'll be in touch soon.
                </Typography>
              </Box>
            ) : (
              <Box fullWidth>
                <Typography color="text.primary" sx={{ mt: 2 }}>
                  Need more words? Click to connect with sales for a custom
                  plan.
                </Typography>
                <Button
                  fullWidth
                  variant="contained"
                  color="primary"
                  sx={{
                    fontWeight: "bold",
                    color: "white",
                    fontSize: 16,
                    mt: 1,
                  }}
                  onClick={() => handleUpgrade()}
                >
                  Upgrade
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Popover>
    </Box>
  );
}
