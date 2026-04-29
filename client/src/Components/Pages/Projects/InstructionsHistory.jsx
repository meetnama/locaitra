import { Dialog, DialogContent, DialogTitle, Typography } from "@mui/material";
import React, { useState } from "react";
import Timeline from "@mui/lab/Timeline";
import TimelineSeparator from "@mui/lab/TimelineSeparator";
import TimelineConnector from "@mui/lab/TimelineConnector";
import TimelineDot from "@mui/lab/TimelineDot";
import TimelineItem, { timelineItemClasses } from "@mui/lab/TimelineItem";
import TimelineContent from "@mui/lab/TimelineContent";
import moment from "moment/moment";

export default function InstructionsHistory(props) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div onClick={() => setOpen(true)}>{props.children}</div>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Instructions history</DialogTitle>
        <DialogContent>
          <Timeline
            sx={{
              [`& .${timelineItemClasses.root}:before`]: {
                flex: 0,
                p: 0,
              },
              p: 0,
              m: 0,
            }}
          >
            {props?.history?.length > 0 ? (
              props?.history?.map((instructions, index) => {
                return (
                  <TimelineItem key={index}>
                    <TimelineSeparator>
                      <TimelineDot />
                      <TimelineConnector />
                    </TimelineSeparator>
                    <TimelineContent>
                      <Typography color="text.secondary" variant="subtitle2">
                        {moment(instructions?.added).format(
                          "MMMM Do YYYY, h:mm A"
                        )}
                      </Typography>
                      <Typography sx={{ whiteSpace: "break-spaces" }}>
                        {instructions?.text}
                      </Typography>
                    </TimelineContent>
                  </TimelineItem>
                );
              })
            ) : (
              <Typography>No history found.</Typography>
            )}
          </Timeline>
        </DialogContent>
      </Dialog>
    </div>
  );
}
