import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Paper,
} from "@mui/material";
import Slide from "@mui/material/Slide";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";

const Transition = React.forwardRef(function Transition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});

function PaperComponent(props) {
  return <Paper {...props} style={{ marginTop: "-150px" }} />; // Just the Paper component
}

const WelcomeGift = ({ company }) => {
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (company?.welcomeGift === false) {
      setOpen(true);
    }
  }, [company]);

  const handleGetStarted = async () => {
    let updatedCompany = company;
    company.welcomeGift = true;
    let results = await axios.put("/api/companies", updatedCompany);
    if (results.status === 200) {
      queryClient.invalidateQueries(["company"]);
      setOpen(false);
    }
  };

  return (
    <Dialog
      TransitionComponent={Transition}
      keepMounted
      open={open}
      maxWidth="sm"
      PaperComponent={PaperComponent}
    >
      <DialogContent>
        <Typography>
          As a special welcome gift, you have{" "}
          <strong>
            10,000 free <span style={{ color: "#3daba6" }}>AI</span>
          </strong>{" "}
          Words to translate. <br />
          Start your first project now and experience seamless translations!
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button
          onClick={() => handleGetStarted()}
          variant="contained"
          sx={{ color: "white" }}
        >
          Get Started
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WelcomeGift;
