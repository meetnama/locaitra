import React from "react";
import "./ProgressBar.css";
import { useTheme } from "@mui/material";

export default function ProgressBar(props) {
  const theme = useTheme();
  const currentTheme = theme.palette.mode;
  let darkMode = currentTheme === "dark" ? true : false;

  const [readings, setReadings] = React.useState([]);

  function getColorForStatus(status) {
    switch (status) {
      case "Created":
        return darkMode ? "grey" : "#b2b0af"; // light grey
      case "Requested":
        return "#c67e01"; // light green #88b385
      case "Pending":
        return "#ffc800"; // light green #88b385
      case "In Progress":
        return "#47ACA8"; // blue
      case "Completed":
        return "#398033"; // dark green
      default:
        return "#b2b0af"; // default color
    }
  }

  function getStatusReadings(statuses) {
    const statusOrder = [
      "Completed",
      "In Progress",
      "Pending",
      "Requested",
      "Created",
    ];
    const readings = [];

    let count = 0;
    statuses?.forEach((taskStatus) => {
      if (taskStatus !== "Closed") {
        count++;
      }
    });

    statusOrder.forEach((status) => {
      let statusCount = 0;

      statuses?.forEach((taskStatus) => {
        if (taskStatus === status) {
          statusCount++;
        }
      });

      const percentage = (statusCount / count) * 100;
      const color = getColorForStatus(status);

      readings.push({
        value: percentage,
        color: color,
      });
    });

    return readings;
  }

  React.useEffect(() => {
    setReadings(getStatusReadings(props.statuses));
  }, [props.statuses]);
  const { bars } = React.useMemo(() => {
    const bars = [];

    readings.forEach((item, i) => {
      if (item.value > 0) {
        bars.push(
          <div
            className="bar"
            style={{ backgroundColor: item.color, width: item.value + "%" }}
            key={i}
          ></div>
        );
      }
    });

    return { bars };
  }, [readings]);

  return (
    <div className="multicolor-bar">
      <div className="bars">{bars}</div>
    </div>
  );
}
