const JwtStrategy = require("passport-jwt").Strategy;
const ExtractJwt = require("passport-jwt").ExtractJwt;
const GoogleStrategy = require("passport-google-oauth20").Strategy;
// require the models directly so their schemas register. The previous
// pattern (`mongoose.model("users")`) was a *lookup* that depended on
// some other file having required the model first — a load-order time
// bomb that broke after round-10's reorg made the boot sequence cleaner.
const User = require("../models/User");
const Profile = require("../models/Profile");
const keys = require("./keys"); // ../config/keys
const jwt = require("jsonwebtoken");
const { sendEmail } = require("../services/email");

const cookieExtractor = (req) => {
  let token = null;
  if (req && req.cookies) {
    token = req.cookies["token"];
  }

  return token;
};

const options = {};
options.jwtFromRequest = ExtractJwt.fromExtractors([
  ExtractJwt.fromAuthHeaderAsBearerToken(),
  cookieExtractor,
]);
options.secretOrKey = keys.secretOrKey;

module.exports = (passport) => {
  // Lazy-require to avoid loading models before mongoose connects in tests
  // that import this module without a DB.
  const { isJtiRevoked, touchJti } = require("../utils/sessions");

  passport.use(
    new JwtStrategy(options, async (jwt_payload, done) => {
      try {
        // If the token carries a jti, enforce revocation. Tokens minted
        // before sessions existed have no jti and bypass this check —
        // they remain alive until expiry.
        if (jwt_payload.jti) {
          if (await isJtiRevoked(jwt_payload.jti)) {
            return done(null, false);
          }
          // bump lastSeenAt fire-and-forget
          touchJti(jwt_payload.jti);
        }
        const user = await User.findById(jwt_payload.id);
        if (!user) return done(null, false);
        // Surface jti onto the user object so /logout can revoke it
        // without parsing the cookie a second time.
        user.jti = jwt_payload.jti || null;
        return done(null, user);
      } catch (err) {
        return done(err, false);
      }
    })
  );

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          callbackURL:
            process.env.GOOGLE_CALLBACK_URL ||
            "http://localhost:5005/auth/google/callback",
        },
        // Sign-in only flow: SSO joins an existing Locaitra account by email.
        // Auto-provisioning new users via Google is intentionally NOT done —
        // sign-up still goes through the normal flow which requires a
        // company / role decision. This avoids creating orphan tenants.
        async function (accessToken, refreshToken, profile, cb) {
          try {
            const email =
              profile?.emails?.find?.((e) => e?.verified)?.value ||
              profile?.emails?.[0]?.value;
            if (!email) {
              return cb(null, false, {
                message: "Google profile had no email",
              });
            }
            const user = await User.findOne({
              email: email.toLowerCase().trim(),
            });
            if (!user) {
              return cb(null, false, {
                message: "no Locaitra account for this Google email",
              });
            }
            return cb(null, user);
          } catch (err) {
            return cb(err, null);
          }
        }
      )
    );
  }

  // passport.use(
  //   new ProzPassportStrategy(
  //     {
  //       clientID: process.env.PROZ_CLIENT_ID,
  //       clientSecret: process.env.PROZ_CLIENT_SECRET,
  //       callbackURL: "http://localhost:5005/auth/proz/callback",
  //     },
  //     function (accessToken, refreshToken, profile, done) {
  //       console.log("proz auth data: ", profile);
  //       return done(err, profile);
  //       // User.findOrCreate({ uuid: profile.uuid }, function (err, user) {
  //       //   return done(err, user);
  //       // });
  //     }
  //   )
  // );

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser((id, done) => {
    User.findById(id, (err, user) => {
      if (err) return done(err, null);
      if (!user) return done(null, false);

      const payload = {
        id: user.id,
        name: user.name,
        email: user.email,
      }; // creates JWT payload

      jwt.sign(
        payload,
        keys.secretOrKey,
        { expiresIn: 604800 },
        (err, token) => {
          if (err) return done(err, null);
          done(null, token);
        }
      );
    });
  });
};
