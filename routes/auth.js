const router = require("express").Router();
const passport = require("passport");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const keys = require("../config/keys");
const { logger } = require("../utils/log");

router.get("/test", (req, res) => {
  res.status(200).json({
    success: true,
    message: "This endpoint works correctly.",
  });
});

// router.post(
//   "/test_auth",
//   passport.authenticate("jwt", { session: false }),
//   (req, res) => {
//     let newList = [];
//     let newRFC = [];

//     let filterList = JSON.parse(req.body.filterList);
//     let rfcList = JSON.parse(req.body.rfcList);

//     rfcList.map((lang) => {
//       let alpha2 = lang.code.split("-")[0];
//       let filtered = filterList.filter((langu) => langu["639-1"] === alpha2);

//       if (filtered.length > 0) {
//         newList.push(filtered[0]);
//       }
//     });

//     rfcList.map((lan) => {
//       let alpha2 = lan.code.split("-")[0];

//       let filtered = filterList.filter((langu) => langu["639-1"] === alpha2);

//       if (filtered.length > 0) {
//         newRFC.push(lan);
//       }
//     });

//     let newNewList = [...new Set(newList)];
//     res.status(200).send(newNewList);
//   }
// );

// when login failed, send failed msg

router.get("/login/failed", (req, res) => {
  res.status(401).json({
    success: false,
    message: "user failed to authenticate.",
  });
});

// When logout, redirect to client
router.get("/logout", (req, res) => {
  req.session = null;
  req.logout();
  res.redirect("/");
});

// auth with google
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["email", "profile"],
    session: false,
  })
);

// Google callback — verifies, mints a JWT cookie matching the /login flow,
// and redirects to the SPA. session:false keeps this stateless (the JWT
// cookie is what carries the auth, just like /api/users/login).
router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: "/auth/login/failed",
    session: false,
  }),
  (req, res) => {
    if (!req.user) {
      return res.redirect("/auth/login/failed");
    }
    const payload = {
      id: req.user._id || req.user.id,
      name: req.user.name,
      email: req.user.email,
    };
    jwt.sign(
      payload,
      keys.secretOrKey,
      { expiresIn: 604800 },
      (err, token) => {
        if (err) {
          logger.error({ err: err.message }, "google callback: jwt sign failed");
          return res.redirect("/auth/login/failed");
        }
        const tokenCookie = cookie.serialize("token", token, {
          httpOnly: true,
          maxAge: 604800,
          path: "/",
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        });
        res.setHeader("Set-Cookie", tokenCookie);
        // WEB_URL points to the SPA root; default to Vite dev server.
        res.redirect(process.env.WEB_URL || "http://localhost:5173/");
      }
    );
  }
);

// router.get("/proz", passport.authenticate("proz-passport"));

// router.get(
//   "/proz/callback",
//   passport.authenticate("proz-passport", { failureRedirect: "/login" }),
//   function (req, res) {
//     // Successful authentication, redirect home.
//     res.redirect("/");
//   }
// );

module.exports = router;
