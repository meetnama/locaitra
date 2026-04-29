const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const keys = require("../../config/keys");
const passport = require("passport");
const { sendEmail, queueEmail } = require("../../services/email");
const geoip = require("geoip-lite");
const { getAllInfoByISO } = require("iso-country-currency");
const requestIp = require("request-ip");
const axios = require("axios");
const { rateLimit } = require("../../utils/rate-limit");
const { audit } = require("../../utils/audit-log");
const mfa = require("../../utils/mfa");
const { logger } = require("../../utils/log");
const { checkPasswordBreached } = require("../../utils/password-breach");
const sessions = require("../../utils/sessions");

// IP-based login limit — catches local brute-force / scripted attacks.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  name: "login",
  keyFn: (req) =>
    `${req.headers["x-forwarded-for"] || req.ip}|${req.body?.email || ""}`,
});
// Per-account login limit — catches distributed credential stuffing where
// the attacker rotates IPs but keeps targeting the same email. Stricter
// than the per-IP limit on purpose; the legitimate user has their browser
// remembering the password and rarely fails 5 times in 15 min.
const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  name: "login_account",
  keyFn: (req) =>
    (req.body?.email || "").toLowerCase().trim() || "__no_email__",
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  name: "register",
});
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  name: "forgot",
  keyFn: (req) =>
    `${req.headers["x-forwarded-for"] || req.ip}|${req.body?.email || ""}`,
});
const reVerifyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  name: "re_verify",
});
const locationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  name: "location",
});

const User = require("../../models/User");
const Project = require("../../models/Project");
const Profile = require("../../models/Profile");
const Company = require("../../models/Company");
const Invoice = require("../../models/Invoice");
const Notification = require("../../models/Notification");
const cookie = require("cookie");

async function getCountryInfoFromIp(ipAddress) {
  const apiUrl = `https://ipapi.co/${ipAddress}/json/`;

  try {
    const response = await axios.get(apiUrl);

    return {
      city: response.data.city,
      country: response.data.country_name,
      timezone: response.data.timezone,
      country_calling_code: response.data.country_calling_code,
      utc_offset: response.data.utc_offset,
      in_eu: response.data.in_eu,
    };
  } catch (error) {
    console.error(`Error getting country info from IP: ${error}`);
    return {
      code: undefined,
      label: undefined,
      phone: undefined,
      city: undefined,
    };
  }
}

// @route   POST api/users/register
// @desc    register user
// @access  public
router.post("/register", registerLimiter, async (req, res) => {
  const ip =
    process.env.NODE_ENV === "production"
      ? requestIp.getClientIp(req)
      : "41.35.161.248";

  const countryInfo = await getCountryInfoFromIp(ip);

  try {
    const user = await User.findOne({ email: req.body.email });
    if (user) {
      return res.status(400).json({ email: "Account already exists." });
    }

    // Best-effort breach check. checkPasswordBreached fails open if HIBP
    // is unreachable, so we never block signup on its outage.
    if (typeof req.body.password === "string" && req.body.password.length > 0) {
      const breach = await checkPasswordBreached(req.body.password);
      if (breach.breached) {
        await audit(req, "user.register", {
          outcome: "denied",
          target: { email: req.body.email },
          meta: { reason: "breached_password", count: breach.count },
        });
        return res.status(400).json({
          password:
            "This password appears in known breach databases. Please pick a different one.",
          breachCount: breach.count,
        });
      }
    }

    const newUser = new User({
      name: {
        first: req.body.first,
        last: req.body.last,
      },
      email: req.body.email,
      password: req.body.password,
      country: countryInfo,
      joinDate: req.body.joinDate,
    });

    const hash = await bcrypt.hash(newUser.password, 10);
    newUser.password = hash;

    const userResult = await newUser.save();

    const newProfile = await new Profile({
      user: userResult._id,
      name: {
        first: req.body.first,
        last: req.body.last,
      },
      email: req.body.email,
    }).save();

    let companyId;

    if (req.body.joining === "true") {
      companyId = req.body.company;
    } else {
      const newCompanyData = {
        name: "",
        address: "",
        city: "",
        country: "",
        phone: "",
        members: [
          {
            profileID: newProfile._id,
            email: req.body.email,
            accessLevel: "admin",
            status: "Joined",
            active: true,
            isOwner: true,
          },
        ],
        owner: {
          user: newUser._id,
          profile: newProfile._id,
        },
        createdAt: req.body.joinDate,
      };

      function generateNumericId() {
        let newID = Math.floor(100000 + Math.random() * 900000).toString();
        return (newCompanyData.shortID = newID);
      }

      generateNumericId();

      let isIdExists = await Company.findOne({
        shortID: newCompanyData.shortID,
      });
      if (isIdExists) {
        generateNumericId();
      }

      let newCompany = await new Company(newCompanyData).save();

      companyId = newCompany._id;
    }

    var verificationToken = jwt.sign({ _id: newUser._id }, keys.secretOrKey, {
      expiresIn: "24h",
    });

    queueEmail({
      emailSubject: "Verify Your Email | Locaitra",
      name: {
        first: userResult.name.first,
        last: userResult.name.last,
      },
      email: userResult.email,
      template: "verify",
      data: {
        url: `${process.env.WEB_URL}verify?token=${verificationToken}`,
      },
    });

    queueEmail({
      emailSubject: "Welcome to LOCAITRA – Let’s Get Started!",
      name: {
        first: req.body.first,
        last: req.body.last,
      },
      email: req.body.email,
      template: "welcome",
      data: {
        clientName: req.body.first,
        email: process.env.EMAIL,
      },
    });

    await Profile.updateOne(
      { user: userResult._id },
      {
        company: companyId,
      }
    ).then(async (_) => {
      await Company.updateOne(
        { _id: companyId, "members.email": req.body.email },
        {
          $set: {
            "members.$[member].profileID": newProfile._id,
            "members.$[member].accessLevel": "member",
            "members.$[member].status": "Joined",
          },
        },
        {
          arrayFilters: [{ "member.email": req.body.email }],
        }
      ).catch((error) => console.error(error));
    });

    // sending verification email

    var verificationToken = jwt.sign(
      { _id: userResult._id },
      keys.secretOrKey,
      {
        expiresIn: "24h",
      }
    );

    return res.json({
      userID: userResult._id,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
});

// @route   POST api/users/login
// @desc    login User / returning JWT token
// @access  public
router.post("/login", loginLimiter, loginAccountLimiter, (req, res) => {
  const email = req.body.email;
  const password = req.body.password;

  let errors = {};

  try {
    // find user by email
    User.findOne({ email })
      .then((user) => {
        // check for user
        if (!user) {
          errors.email =
            "The email address you entered is not associated with any account.";
          return res.status(404).json(errors);
        }
        // check password
        bcrypt
          .compare(password, user.password)
          .then(async (isMatch) => {
            if (!isMatch) {
              audit(req, "user.login", {
                outcome: "denied",
                target: { email },
                meta: { reason: "bad_password" },
              });
            }
            if (isMatch) {
              // 2FA gate. If the user has 2FA enabled, password alone is
              // not enough — we require either a current TOTP or a
              // backup code. The first request typically only carries
              // email+password; we respond with mfa_required and the
              // client re-submits with mfaCode.
              if (user.mfaEnabled) {
                const submittedCode = req.body.mfaCode;
                const submittedBackup = req.body.mfaBackupCode;
                if (!submittedCode && !submittedBackup) {
                  return res.status(401).json({ mfa_required: true });
                }
                let mfaOk = false;
                if (submittedCode) {
                  mfaOk = mfa.verifyToken(user.mfaSecret, submittedCode);
                }
                if (!mfaOk && submittedBackup) {
                  const idx = await mfa.findBackupCodeIndex(
                    submittedBackup,
                    user.mfaBackupCodes || []
                  );
                  if (idx >= 0) {
                    user.mfaBackupCodes.splice(idx, 1);
                    await user.save();
                    mfaOk = true;
                  }
                }
                if (!mfaOk) {
                  await audit(req, "user.login", {
                    outcome: "denied",
                    target: { email },
                    meta: { reason: "mfa_invalid" },
                  });
                  return res.status(401).json({ mfa_invalid: true });
                }
              }

              // user matched. Mint a jti so we can revoke this specific
              // session later from the active-sessions UI.
              const jti = require("crypto").randomUUID();
              const payload = {
                id: user.id,
                name: user.name,
                email: user.email,
                joinDate: user.joinDate,
                trial: user.trial,
                jti,
              }; // creates JWT payload

              // sign token & token expiry 7d
              jwt.sign(
                payload,
                keys.secretOrKey,
                { expiresIn: 604800 },
                async (err, token) => {
                  const tokenCookie = cookie.serialize("token", token, {
                    httpOnly: true,
                    maxAge: 604800,
                    path: "/",
                    sameSite: "lax",
                    secure: process.env.NODE_ENV === "production",
                  });
                  res.setHeader("Set-Cookie", tokenCookie);

                  // Record this session so /sessions can list it and
                  // /sessions/:id (or /logout) can revoke its jti.
                  await sessions.recordLogin(
                    req,
                    user,
                    jti,
                    new Date(Date.now() + 604800 * 1000)
                  );

                  let userData = { ...user.toJSON() };
                  delete userData.country;
                  delete userData.password;
                  delete userData.mfaSecret;
                  delete userData.mfaBackupCodes;
                  userData.isAuthenticated = true;

                  let profile = await Profile.findOne({ user: userData?._id });
                  let company = await Company.findById(profile.company);

                  audit(req, "user.login", {
                    outcome: "success",
                    target: { email },
                  });

                  return res.status(200).json({
                    userData,
                    profile,
                    company,
                  });
                }
              );
            } else {
              errors.password = "Password is incorrect.";
              console.error("errors", errors);
              return res.status(400).json(errors);
            }
          })
          .catch((error) => console.error(error));
      })
      .catch((error) => console.error(error));
  } catch (error) {
    console.log(error);
  }
});

router.put(
  "/logout",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      // Revoke the underlying session so the JWT can't be replayed even
      // if it leaks (we strip the cookie below either way).
      if (req.user?.jti) {
        await sessions.revokeJti(req.user.jti, "logout");
      }
      const tokenCookie = await cookie.serialize("token", "", {
        httpOnly: true,
        maxAge: -1, // Set maxAge to -1 to remove the cookie
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production", // only set 'secure' in production
      });
      await res.setHeader("Set-Cookie", tokenCookie);
      return res.status(200).send();
    } catch (error) {
      console.error(error);
      return res.status(500).send();
    }
  }
);

// @route   POST api/users/login
// @desc    login User / returning JWT token
// @access  public
router.post(
  "/edit",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const { first, last, password, email, _id } = req.body;
    let errors = {};

    function payload() {
      User.updateOne(
        { _id },
        {
          name: {
            first: first,
            last: last,
          },
          email: email,
        }
      )
        .then((_) => {
          const payload = {
            id: _id,
            name: {
              first: first,
              last: last,
            },
            email: email,
          }; // creates JWT payload

          // sign token & token expiry 3600 = one hour
          jwt.sign(
            payload,
            keys.secretOrKey,
            { expiresIn: 604800 },
            (err, token) => {
              const tokenCookie = cookie.serialize("token", token, {
                httpOnly: true,
                maxAge: 604800,
                path: "/",
                sameSite: "lax",
                secure: process.env.NODE_ENV === "production", // only set 'secure' in production
              });
              res.setHeader("Set-Cookie", tokenCookie);

              res.status(200).json({
                success: true,
                // token: "bearer " + token,
              });
            }
          );
        })
        .catch((error) => console.error(error));
    }

    function checkPassword(user) {
      if (password) {
        // check password
        bcrypt.compare(user.password, password).then((isMatch) => {
          if (!isMatch) {
            // encrypting the new password
            bcrypt.genSalt(10, (err, salt) => {
              bcrypt.hash(password, salt, (err, hash) => {
                if (err) throw err;

                User.updateOne(
                  { _id },
                  {
                    name: {
                      first: first,
                      last: last,
                    },
                    password: hash,
                    email: email,
                  }
                ).then((_) => {
                  payload();
                });
              });
            });
          }
        });
      } else {
        User.updateOne(
          { _id },
          {
            name: {
              first: first,
              last: last,
            },
            email: email,
          }
        ).then((_) => {
          payload();
        });
      }
    }

    // find user by email
    User.findOne({ email })
      .then((user) => {
        // check for user
        if (user) {
          if (user._id != _id) {
            errors.email = "Email already exists";

            return res.status(404).json(errors);
          } else checkPassword(user);
        } else {
          User.findOne({ _id })
            .then((user) => {
              checkPassword(user);
            })
            .catch((error) => console.error(error));
        }
      })
      .catch((error) => console.error(error));
  }
);

router.post(
  "/update",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const ip =
      process.env.NODE_ENV === "production"
        ? requestIp.getClientIp(req)
        : "41.35.161.248";

    const { first, last, email, _id } = req.body;
    let errors = {};

    try {
      const user = await User.findOne({ email });

      if (user && user._id != _id) {
        errors.email = "Email address already exists.";
        return res.status(404).json(errors);
      } else {
        await User.updateOne(
          { _id },
          {
            name: {
              first,
              last,
            },
            email,
          }
        );

        await Profile.updateMany(
          { user: _id },
          {
            name: {
              first,
              last,
            },
            email,
          }
        );

        return res.status(200).send();
      }
    } catch (error) {
      console.error(error);
    }
  }
);

router.post("/forgot_password", forgotLimiter, async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      audit(req, "user.forgot_password", {
        outcome: "denied",
        target: { email: req.body.email },
        meta: { reason: "user_not_found" },
      });
      return res
        .status(404)
        .json({ email: "No user found for this email address" });
    }

    const token = jwt.sign({ _id: user._id }, keys.secretOrKey, {
      expiresIn: "1h",
    });
    user.resetPasswordToken = token;
    await user.save();
    audit(req, "user.forgot_password", {
      outcome: "success",
      target: { email: user.email, userId: user._id?.toString() },
    });

    try {
      await sendEmail({
        emailSubject: req.body.emailSubject,
        email: req.body.email,
        template: "resetPassword",
        name: user.name,
        data: {
          url: `${process.env.WEB_URL}reset_password?token=${token}`,
        },
      });
      return res.status(200).send();
    } catch (emailErr) {
      console.error("forgot_password email send failed:", emailErr);
      return res.status(502).json({
        email: "Could not send the reset email. Please try again later.",
      });
    }
  } catch (err) {
    console.error("forgot_password error:", err);
    return res.status(500).json({ email: "Server error. Please try again." });
  }
});

router.post("/reset_password_token", (req, res) => {
  const { token } = req.body;
  jwt.verify(token, keys.secretOrKey, function (err, decoded) {
    if (err) {
      return res.status(500).send();
    }

    User.findOne({ _id: decoded._id }).then((user) => {
      res.status(200).send(user);
    });
  });
});

router.post("/reset_password", (req, res) => {
  const { token, password, _id } = req.body;
  jwt.verify(token, keys.secretOrKey, function (err, decoded) {
    if (err) {
      audit(req, "user.reset_password", {
        outcome: "denied",
        meta: { reason: "token_invalid" },
      });
      return res.status(404).json({ email: "token expired" });
    }
    audit(req, "user.reset_password", {
      outcome: "success",
      target: { userId: decoded._id },
    });

    bcrypt.genSalt(10, (err, salt) => {
      if (err) {
        return res.status(500).send();
      }

      bcrypt.hash(password, salt, (err, hash) => {
        if (err) {
          return res.status(500).send();
        }

        User.updateOne(
          { _id },
          {
            password: hash,
          }
        ).then((_) => {
          res.status(200).send();
        });
      });
    });
  });
});

router.post("/verify", async (req, res) => {
  const { token } = req.body;

  try {
    // Check if token is present
    if (!token) {
      return res
        .status(400)
        .json({ message: "Verification token is missing." });
    }

    // Verify the JWT token
    const decoded = jwt.verify(token, keys.secretOrKey);

    // Find the user by ID
    const user = await User.findById(decoded._id);

    // Check if user exists
    if (!user) {
      return res
        .status(404)
        .json({ message: "Verification link expired or user not found." });
    }

    // Delete password from user object (important for security)
    delete user.password;

    // Update user email verification status
    await User.updateOne({ _id: user._id }, { emailVerified: true });

    // Send successful response
    return res
      .status(200)
      .json({ message: "Email verified successfully", user }); // Include a success message
  } catch (error) {
    // Handle different error types appropriately
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid verification token." });
    } else if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "Verification link has expired." });
    } else if (error.name === "CastError" && error.kind === "ObjectId") {
      return res.status(400).json({ message: "Invalid user ID in the token." });
    } else {
      return res.status(500).json({ message: "Internal server error." });
    }
  }
});

router.post("/re_verify", reVerifyLimiter, async (req, res) => {
  let user = await User.findOne({ email: req.body.email });

  if (!user) {
    return res.status(404).send("User not found"); // Or a more appropriate error message
  }

  var verificationToken = jwt.sign({ _id: user._id }, keys.secretOrKey, {
    expiresIn: "24h",
  });

  queueEmail({
    emailSubject: "Verify Your Email | Locaitra",
    name: {
      first: user.name.first,
      last: user.name.last,
    },
    email: user.email,
    template: "verify",
    data: {
      url: `${process.env.WEB_URL}verify?token=${verificationToken}`,
    },
  });

  return res.status(200).send();
});

router.get("/authenticate", async (req, res) => {
  const { token } = await req.cookies;

  if (!token) {
    // Token is missing: Send 200 OK with null user
    return res.status(200).json({ user: null });
  }

  if (token) {
    try {
      jwt.verify(token, keys.secretOrKey, async function (err, decoded) {
        let user = await User.findById(decoded.id);

        // Handle non-existent user
        if (!user) {
          return res
            .status(401)
            .json({ message: "Invalid token or user not found" });
        }

        let profile = await Profile.findOne({ user: user?._id });
        let company = await Company.findById(profile?.company);
        user = { ...user.toObject(), isAuthenticated: true };

        const data = {
          user,
          company,
          profile,
        };

        await Profile.updateOne(
          { _id: profile._id },
          { $set: { lastSeen: req.query.dateNow } }
        );

        return res.status(200).json(data);
      });
    } catch (err) {
      console.error("Error authenticating user:", err);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
});

// router.get(
//   "/notifications",
//   passport.authenticate("jwt", { session: false }),
//   (req, res) => {
//     // User.find({_id: req.user})
//   }
// );

router.post("/get_location_currency", locationLimiter, (req, res) => {
  let ip = req.body.ip;
  let geo = geoip.lookup(ip);
  let currencyCode = getAllInfoByISO(geo.country);
  res.status(200).send({
    countryCode: geo.country,
    countryName: currencyCode.countryName,
    currency: currencyCode.currency,
  });
});

router.post(
  "/add_phone",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requester = await User.findOne({ _id: req.user._id });
      if (!requester || requester.email !== req.body.userEmail) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const phone =
        typeof req.body.userPhone === "string" ? req.body.userPhone : "";
      await User.updateOne({ _id: requester._id }, { phone });
      return res.sendStatus(200);
    } catch (err) {
      console.error("/add_phone error:", err);
      return res.status(500).send();
    }
  }
);

router.get(
  "/dashboard_data",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let projectsCount = await Project.countDocuments({
      company: req.query.companyId,
      archived: { $ne: true },
      "status.name": { $nin: ["Completed", "Closed"] },
      ...req.query.projectsProps,
    }).catch((error) => console.error(error));

    let recentProjects = await Project.find({
      company: req.query.companyId,
      // "status.name": { $nin: ["Completed", "Closed"] },
      archived: { $ne: true },
      ...req.query.projectsProps,
    })
      .sort([["_id", -1]])
      .limit(3)
      .populate("tasks", "status")
      .catch((error) => console.error(error));

    let financeDocCount = await Invoice.countDocuments({
      company: req.query.companyId,
      status: { $in: req.query.financeProps },
    }).catch((error) => console.error(error));

    let recentFinanceDoc = await Invoice.find({
      company: req.query.companyId,
      status: { $in: req.query.financeProps },
    })
      .sort([["_id", -1]])
      .limit(3)
      .populate("project", "name")
      .catch((error) => console.error(error));

    return res.status(200).send({
      projects: {
        count: projectsCount,
        recent: recentProjects.map((project) => {
          let taskStatuses = project.tasks.map((task) => task.status.name);
          return {
            ...project._doc,
            tasks: taskStatuses,
          };
        }),
      },
      finance: {
        count: financeDocCount,
        recent: recentFinanceDoc,
      },
    });
  }
);

// Debug endpoint - disabled outside development
if (process.env.NODE_ENV !== "production") {
  router.get(
    "/test",
    passport.authenticate("jwt", { session: false }),
    (req, res) => {
      res.status(200).json({ success: true });
    }
  );
}

router.get(
  "/test_auth",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    res.status(200).send("You got it.");
  }
);

router.post(
  "/notify",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      let newNotification = await Notification.create(req.body);

      res.status(200).send(newNotification);
    } catch (error) {
      console.error("Error creating a notification:", error);
      res.status(500).send("Internal Server Error");
    }
  }
);

router.post(
  "/notify_email",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      let toUser = await Profile.findOne({ _id: req.body.profileId });

      queueEmail({
        email: toUser.email,
        emailSubject: req.body.subject,
        template: req.body.template,
        data: {
          emailBody: req.body.emailBody,
          url: `${process.env.WEB_URL}${req.body.url}`,
        },
      });

      res.status(200).send();
    } catch (error) {
      console.error("Error sending an email notification:", error);
      res.status(500).send("Internal Server Error");
    }
  }
);

// =========================================================================
// 2FA / TOTP
// =========================================================================

// POST /api/users/2fa/enroll — generates a fresh TOTP secret + QR data URL.
// Stored as "pending" on the User; mfaEnabled flips after /2fa/verify.
router.post(
  "/2fa/enroll",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      if (!mfa.isAvailable()) {
        return res.status(503).json({
          error: "2FA libraries not installed (speakeasy + qrcode required)",
        });
      }
      const user = await User.findById(req.user.id || req.user._id);
      if (!user) return res.status(404).json({ error: "user not found" });
      if (user.mfaEnabled) {
        return res.status(409).json({
          error: "2FA already enabled — disable first to re-enroll",
        });
      }
      const secret = await mfa.createSecret({ accountLabel: user.email });
      user.mfaSecret = secret.base32;
      await user.save();
      return res.status(200).json({
        otpauthUrl: secret.otpauthUrl,
        qrDataUrl: secret.qrDataUrl,
      });
    } catch (err) {
      logger.error({ err: err.message }, "2fa enroll failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/users/2fa/verify   body: { code }
// Confirms the pending secret with a code, flips mfaEnabled, returns
// 10 one-time backup codes (shown ONCE — only the hashes are stored).
router.post(
  "/2fa/verify",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const user = await User.findById(req.user.id || req.user._id);
      if (!user) return res.status(404).json({ error: "user not found" });
      if (!user.mfaSecret) {
        return res
          .status(400)
          .json({ error: "no pending enrollment — call /2fa/enroll first" });
      }
      if (!mfa.verifyToken(user.mfaSecret, req.body?.code)) {
        return res.status(401).json({ error: "invalid code" });
      }
      const codes = await mfa.generateBackupCodes(10);
      user.mfaEnabled = true;
      user.mfaBackupCodes = codes.hashed;
      await user.save();
      await audit(req, "user.mfa_enabled");
      return res
        .status(200)
        .json({ enabled: true, backupCodes: codes.plain });
    } catch (err) {
      logger.error({ err: err.message }, "2fa verify failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/users/2fa/disable   body: { code, backupCode }
router.post(
  "/2fa/disable",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const user = await User.findById(req.user.id || req.user._id);
      if (!user) return res.status(404).json({ error: "user not found" });
      if (!user.mfaEnabled) {
        return res.status(400).json({ error: "2FA is not enabled" });
      }
      let ok = mfa.verifyToken(user.mfaSecret, req.body?.code);
      if (!ok && req.body?.backupCode) {
        const idx = await mfa.findBackupCodeIndex(
          req.body.backupCode,
          user.mfaBackupCodes || []
        );
        ok = idx >= 0;
      }
      if (!ok) {
        return res
          .status(401)
          .json({ error: "invalid 2FA code or backup code" });
      }
      user.mfaEnabled = false;
      user.mfaSecret = null;
      user.mfaBackupCodes = [];
      await user.save();
      await audit(req, "user.mfa_disabled");
      return res.status(200).json({ enabled: false });
    } catch (err) {
      logger.error({ err: err.message }, "2fa disable failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

// =========================================================================
// Active sessions (per-user list + revoke)
// =========================================================================

router.get(
  "/sessions",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const list = await sessions.listSessions(req.user._id || req.user.id);
      return res.status(200).json(list);
    } catch (err) {
      logger.error({ err: err.message }, "sessions list failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

router.delete(
  "/sessions/:id",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const ok = await sessions.revokeSession(
        req.user._id || req.user.id,
        req.params.id
      );
      if (!ok) {
        return res
          .status(404)
          .json({ error: "session not found or already revoked" });
      }
      await audit(req, "user.session_revoked", {
        target: { sessionId: req.params.id },
      });
      return res.status(200).json({ revoked: true });
    } catch (err) {
      logger.error({ err: err.message }, "session revoke failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

// =========================================================================
// Password change with HIBP breach check
// =========================================================================

router.put(
  "/password",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        newPassword.length < 8
      ) {
        return res.status(400).json({
          error: "currentPassword and newPassword (>= 8 chars) required",
        });
      }
      const user = await User.findById(req.user._id || req.user.id);
      if (!user) return res.status(404).json({ error: "user not found" });

      const ok = await bcrypt.compare(currentPassword, user.password);
      if (!ok) {
        return res
          .status(401)
          .json({ error: "current password is incorrect" });
      }

      const breach = await checkPasswordBreached(newPassword);
      if (breach.breached) {
        await audit(req, "user.password_change", {
          outcome: "denied",
          meta: { reason: "breached_password", count: breach.count },
        });
        return res.status(400).json({
          error:
            "password appears in known breach databases — choose a different one",
          breachCount: breach.count,
        });
      }

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
      await user.save();
      await audit(req, "user.password_change", { outcome: "success" });
      return res.status(200).json({ updated: true });
    } catch (err) {
      logger.error({ err: err.message }, "password change failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
