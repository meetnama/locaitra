import {
  Avatar,
  Badge,
  Box,
  Divider,
  IconButton,
  Menu,
  Tooltip,
  Typography,
} from "@mui/material";
import React, { useEffect, useState } from "react";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useCompany, useProfile } from "../../Logic/queries";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import moment from "moment/moment";
import AssignmentIcon from "@mui/icons-material/Assignment";
import { useNavigate } from "react-router-dom";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import NotificationsIcon from "@mui/icons-material/Notifications";

export default function Notifications() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: company } = useCompany();
  const { data: profile } = useProfile();

  const [anchorEl, setAnchorEl] = useState(null);
  const [unseenCount, setUnseenCount] = useState(0);

  const open = Boolean(anchorEl);

  const { data: notifications } = useQuery(
    ["notifications", company?._id, profile?._id],
    async () => {
      let results = await axios.get("/api/notifications", {
        params: {
          company: company?._id,
          to: profile?._id,
        },
      });

      return results.data;
    },
    {
      enabled: !!company && !!profile,
    }
  );

  useEffect(() => {
    let unseen = notifications?.filter((noti) => noti.seen === false);
    setUnseenCount(unseen?.length);
  }, [notifications]);

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLinkClick = async (notification) => {
    let results = await axios.put("/api/notifications", {
      _id: notification?._id,
      seen: true,
    });

    if (results.status === 200) {
      navigate(notification.url);
      queryClient.invalidateQueries(["notifications"]);
      handleClose();
    }
  };

  const notificationIcon = (type) => {
    switch (type) {
      case "Assignments":
        return <AssignmentIcon />;
      case "Projects":
        return <NotificationsIcon />;
      default:
        <InfoRoundedIcon />;
    }
  };

  return (
    <div>
      <Tooltip title="Notifications">
        <IconButton sx={{ color: "white" }} onClick={handleClick}>
          <Badge badgeContent={unseenCount} color="error">
            <NotificationsNoneIcon />
          </Badge>
        </IconButton>
      </Tooltip>

      <Menu
        id="basic-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        MenuListProps={{
          "aria-labelledby": "basic-button",
        }}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <Box sx={{ px: 2, py: 1, minWidth: 300, maxWidth: 420 }}>
          <Typography fontWeight="bold" variant="h6">
            Notifications
          </Typography>
          <Divider sx={{ mt: 1, mb: 2 }} />
          {notifications?.length === 0 ? (
            <Box
              sx={{
                justifyItems: "center",
                mt: 2,
              }}
            >
              <ErrorOutlineIcon sx={{ fontSize: 30 }} color="secondary" />
              <Typography>No notifications</Typography>
            </Box>
          ) : (
            notifications?.map((notification, index) => {
              return (
                <Box
                  key={index}
                  sx={{
                    display: "flex",
                    mt: index > 0 ? 1.5 : 0,
                  }}
                >
                  <Box
                    sx={{
                      mr: 1.5,
                    }}
                  >
                    <Badge
                      color="primary"
                      variant="dot"
                      anchorOrigin={{
                        vertical: "top",
                        horizontal: "left",
                      }}
                      invisible={notification.seen}
                    >
                      <Avatar>
                        <IconButton
                          sx={
                            {
                              // backgroundColor: "lightGrey",
                              // color: "white",
                            }
                          }
                        >
                          {notificationIcon(notification.type)}
                        </IconButton>
                      </Avatar>
                    </Badge>
                  </Box>
                  <Box>
                    <Typography
                      fontWeight={notification.seen ? "" : "bold"}
                      sx={{
                        ":hover": {
                          cursor: "pointer",
                          textDecoration: "underline",
                        },
                      }}
                      onClick={() => handleLinkClick(notification)}
                    >
                      {notification.message}
                    </Typography>
                    <Typography variant="subtitle2" color="text.secondary">
                      {moment(notification.createdAt).fromNow()}
                    </Typography>
                  </Box>
                </Box>
              );
            })
          )}
        </Box>
      </Menu>
    </div>
  );
}
