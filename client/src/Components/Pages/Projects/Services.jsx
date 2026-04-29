import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Link,
  Collapse,
  useTheme,
} from "@mui/material";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import RadioButtonCheckedIcon from "@mui/icons-material/RadioButtonChecked";

export default function Services({
  service,
  update,
  disableEdit,
  deliveryTime,
  fullAIAdaptation,
}) {
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const [value, setValue] = useState("");
  const [selectedService, setSelectedService] = useState("");

  useEffect(() => {
    setValue(service);
  }, []);

  const handleValueChange = (newValue) => {
    setValue(newValue);
    setSelectedService(newValue);
    update(newValue);
  };

  return (
    <Box>
      <Box sx={{ display: "flex", mt: 2 }}>
        <Box
          sx={{
            width: "100%",
            p: 2,
            border: `1px solid ${darkMode ? "#676563" : "rgb(199 199 199)"}`,
            borderRadius: "0.3rem",
            ":hover":
              disableEdit === true
                ? {
                    cursor: "not-allowed",
                  }
                : {
                    border: `1px solid ${darkMode ? "white" : "black"}`,
                    cursor: "pointer",
                  },
          }}
          onClick={() => {
            disableEdit === false && handleValueChange("AITRA");
          }}
        >
          <Box sx={{ display: "flex" }}>
            {value === "AITRA" ? (
              <RadioButtonCheckedIcon sx={{ color: "text.secondary" }} />
            ) : (
              <RadioButtonUncheckedIcon sx={{ color: "text.secondary" }} />
            )}
            <Typography fontWeight="bold" sx={{ ml: 1 }}>
              <span style={{ color: "#60b6b2" }}>AI</span>
              TRA
            </Typography>
            <Typography sx={{ ml: "auto" }}>
              ${fullAIAdaptation ? 0.015 : 0.01}
            </Typography>
          </Box>
        </Box>
        <Box
          elevation={4}
          sx={{
            width: "100%",
            p: 2,
            ml: 1,
            border: `1px solid ${darkMode ? "#676563" : "rgb(199 199 199)"}`,
            borderRadius: "0.3rem",
            ":hover":
              disableEdit === true
                ? {
                    cursor: "not-allowed",
                  }
                : {
                    border: `1px solid ${darkMode ? "white" : "black"}`,
                    cursor: "pointer",
                  },
          }}
          onClick={() => disableEdit === false && handleValueChange("AITRE")}
        >
          <Box sx={{ display: "flex" }}>
            {value === "AITRE" ? (
              <RadioButtonCheckedIcon sx={{ color: "text.secondary" }} />
            ) : (
              <RadioButtonUncheckedIcon sx={{ color: "text.secondary" }} />
            )}
            <Typography fontWeight="bold" sx={{ ml: 1 }}>
              <span style={{ color: "#60b6b2" }}>AI</span>
              TRE
            </Typography>
            <Typography sx={{ ml: "auto" }}>
              ${fullAIAdaptation ? 0.035 : 0.03}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Collapse in={selectedService === "AITRA"} sx={{ mt: 1 }}>
        <Paper sx={{ p: 2 }} variant="outlined">
          <Typography fontWeight="bold">
            <span style={{ color: "#60b6b2" }}>AI</span> Translation
          </Typography>
          <ul style={{ margin: 0, paddingLeft: "16px" }}>
            <li>
              75% to 92% accuracy:{" "}
              <Typography
                color="text.secondary"
                fontStyle="italic"
                sx={{ display: "inline" }}
              >
                based on the target language & subject
              </Typography>
            </li>
            <li>Instant Turnaround Time</li>
            <li>Delivery within {deliveryTime} min.</li>
            <li>Click of a button.</li>
            <li>Exceptionally cost-effective.</li>
          </ul>
        </Paper>
      </Collapse>

      <Collapse in={selectedService === "AITRE"}>
        <Paper sx={{ p: 2 }} variant="outlined">
          <Typography fontWeight="bold">
            <span style={{ color: "#60b6b2" }}>AI</span> Translation + Editing
          </Typography>
          <ul style={{ margin: 0, paddingLeft: "16px" }}>
            <li>
              Translation Quality & Accuracy:{" "}
              <Typography
                color="text.secondary"
                fontStyle="italic"
                sx={{ display: "inline" }}
              >
                No matter the language pair & subject
              </Typography>
            </li>
            <li>– Instant Turnaround Time.</li>
            <li>
              Delivery based on the reviewing time:{" "}
              <Typography
                color="text.secondary"
                fontStyle="italic"
                sx={{ display: "inline" }}
              >
                by{" "}
                <Link href="https://www.google.com" target="_blank" rel="noopener">
                  Mother_Company
                </Link>
                's expert linguists
              </Typography>{" "}
            </li>
            <li>Click of a button</li>
            <li>Exceptionally cost-effective.</li>
          </ul>
        </Paper>
      </Collapse>
    </Box>
  );
}
