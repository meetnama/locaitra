import { Box, Chip } from "@mui/material";
import React, { useState, useEffect } from "react";

const Timer = ({ startDate, deliveryTime, endDate }) => {
  const [remainingTime, setRemainingTime] = useState(deliveryTime * 60); // Store remaining time in seconds

  useEffect(() => {
    if (!startDate || !deliveryTime || deliveryTime <= 0) {
      return;
    }

    const startTime = new Date(startDate).getTime();
    const totalDuration = deliveryTime * 60; // Total duration in seconds

    const calculateRemainingTime = (
      startDateString,
      endDateString,
      totalDuration
    ) => {
      const startDate = new Date(startDateString);
      const endDate = new Date(endDateString);

      const timeDifferenceInMilliseconds = endDate - startDate;
      const timeDifferenceInSeconds = Math.floor(
        timeDifferenceInMilliseconds / 1000
      );
      const remainingTime = totalDuration - timeDifferenceInSeconds;
      return remainingTime >= 0 ? remainingTime : 0;
    };

    let intervalId;

    if (endDate.length === 0) {
      const updateTimer = () => {
        const now = new Date().getTime();
        const elapsed = Math.floor((now - startTime) / 1000);
        const remaining = Math.max(0, totalDuration - elapsed);
        setRemainingTime(remaining);

        if (remaining <= 0) {
          clearInterval(intervalId);
        }
      };

      updateTimer();
      intervalId = setInterval(updateTimer, 1000);
    } else {
      const remaining = calculateRemainingTime(
        startDate,
        endDate,
        totalDuration
      );
      setRemainingTime(remaining);
    }

    return () => clearInterval(intervalId);
  }, [startDate, deliveryTime, endDate]);

  if (!startDate || !deliveryTime || deliveryTime <= 0) {
    return <p>invalid timer</p>;
  }

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(
      2,
      "0"
    )}`;
  };

  const chipColor = () => {
    const remainingMinutes = Math.floor(remainingTime / 60);
    if (remainingMinutes > 30) {
      return "grey";
    }
    if (remainingMinutes < 30 && remainingMinutes > 14) {
      return "orange";
    }
    if (remainingMinutes < 15) {
      return "red";
    }
  };

  return (
    <Box>
      <Chip
        label={formatTime(remainingTime)}
        variant="contained"
        sx={{
          fontSize: 17,
          backgroundColor: chipColor(),
          color: "white",
          fontWeight: "bold",
          textAlign: "center",
        }}
      />
    </Box>
  );
};

export default Timer;
