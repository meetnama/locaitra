// Copy this file to keys_dev.js and fill in real values.
// keys_dev.js is gitignored.
//
// mongoURI options:
//   - Local MongoDB:  "mongodb://127.0.0.1:27017/locaitra"
//   - MongoDB Atlas:  "mongodb+srv://USER:PASS@cluster.mongodb.net/locaitra"
//   - Docker:         "mongodb://127.0.0.1:27017/locaitra"  (same as local if you forwarded :27017)
//
// secretOrKey: any random string. Used to sign JWTs that authenticate users.
// In production, override via the SECRET_OR_KEY env var (see config/keys_prod.js).

module.exports = {
    mongoURI: "mongodb://127.0.0.1:27017/locaitra",
    secretOrKey: "dev_secret_key_change_me"
};
