import { Box, Typography } from "@mui/material";
import React, { useEffect, useState } from "react";

const Stopwatch = ({ startDate, deliveryTime, endDate, updateProgress }) => {
  const [elapsedTime, setElapsedTime] = useState(0); // in seconds
  const totalDuration = deliveryTime * 60; // Total duration in seconds

  useEffect(() => {
    const startTime = new Date(startDate).getTime();

    const updateStopwatch = () => {
      const now = new Date().getTime();

      if (now >= startTime) {
        const elapsed = Math.floor((now - startTime) / 1000);
        setElapsedTime(Math.min(elapsed, totalDuration)); // Cap at total duration

        // Calculate and send progress
        const progress = (elapsed / totalDuration) * 100;
        updateProgress(progress > 100 ? 100 : progress);
      }
    };

    function calculateTimeDifferenceInSeconds(startDateString, endDateString) {
      const startDate = new Date(startDateString);
      const endDate = new Date(endDateString);
      const timeDifferenceInMilliseconds = endDate - startDate;
      return Math.floor(timeDifferenceInMilliseconds / 1000);
    }

    let intervalId;

    if (!endDate) {
      // More concise check for endDate
      intervalId = setInterval(updateStopwatch, 1000);
    } else {
      const differenceInSeconds = calculateTimeDifferenceInSeconds(
        startDate,
        endDate
      );
      setElapsedTime(Math.min(differenceInSeconds, totalDuration)); // Cap at totalDuration

      // Calculate and send progress for fixed time
      const progress =
        (Math.min(differenceInSeconds, totalDuration) / totalDuration) * 100;
      updateProgress(progress);
    }

    return () => clearInterval(intervalId);
  }, [startDate, endDate, deliveryTime, updateProgress, totalDuration]); // Add totalDuration and updateProgress to the dependency array

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <Box sx={{ width: 80, textAlign: "right" }}>
      <Typography fontSize={27} sx={{ lineHeight: 1 }}>
        {formatTime(elapsedTime)}
      </Typography>
      <Typography
        variant="subtitle2"
        sx={{ lineHeight: 1 }}
        color="text.secondary"
      >
        {deliveryTime} minutes
      </Typography>
    </Box>
  );
};

export default Stopwatch;
