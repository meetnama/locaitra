const express = require("express");
const router = express.Router();
const passport = require("passport");
const axios = require("axios");
const Company = require("../../models/Company");
const { getRequesterCompanyId } = require("../../utils/authz");

router.get(
  "/proz_freelancer_matches",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requestedId =
        typeof req.query.companyID === "string" ? req.query.companyID : null;
      if (!requestedId) {
        return res.status(400).json({ error: "Invalid companyID" });
      }
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (!isMother && requesterCompanyId !== requestedId) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const company = await Company.findOne({ _id: requestedId });

      let headers = {
        Authorization: `Bearer ${company.proz.access_token}`,
      };

      // Check if token needs refreshing
      const currentDate = new Date();
      if (!company.proz.expires_in || currentDate > company.proz.expires_in) {
        try {
          // Call API to refresh token
          const tokenResponse = await axios.post(
            "https://www.proz.com/oauth/token",
            {
              grant_type: "client_credentials",
              client_id: process.env.PROZ_CLIENT_ID,
              client_secret: process.env.PROZ_CLIENT_SECRET,
            }
          );

          // Update the token and tokenUpdated in the database
          company.proz.access_token = tokenResponse.data.access_token;
          company.proz.expires_in = new Date(
            currentDate.getTime() + tokenResponse.data.expires_in * 1000
          ); // Convert seconds to milliseconds
          await company.save();

          headers.Authorization = `Bearer ${company.proz.token}`;
        } catch (refreshError) {
          console.error("Error refreshing token:", refreshError);
          return res.status(500).send("Error refreshing token");
        }
      }

      const response = await axios.get(
        "https://api.proz.com/v2/freelancer-matches",
        {
          params: req.query,
          headers,
        }
      );

      res.status(200).send(response?.data);
    } catch (error) {
      console.error("ProZ API:", error.response.data);
      res.status(500).send("Error occurred while fetching data from Proz");
    }
  }
);

router.post(
  "/proz_user_auth",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const tokenResponse = await axios.post(
        "https://www.proz.com/oauth/token",
        {
          grant_type: "authorization_code",
          code: req.body.authCode,
          redirect_uri: process.env.PROZ_REDIRECT_URL,
        },
        {
          auth: {
            username: process.env.PROZ_CLIENT_ID,
            password: process.env.PROZ_CLIENT_SECRET,
          },
        }
      );

      res.status(200).send(tokenResponse?.data);
    } catch (error) {
      console.error("proz_user_auth:", error.response.data);
      res.status(500).send(error.response.data);
    }
  }
);

module.exports = router;
