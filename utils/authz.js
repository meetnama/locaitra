const Profile = require("../models/Profile");

async function getRequesterCompanyId(req) {
  if (!req.user?._id) return null;
  const profile = await Profile.findOne(
    { user: req.user._id },
    { company: 1 }
  );
  return profile?.company?.toString() || null;
}

async function isMotherCompany(req) {
  const id = await getRequesterCompanyId(req);
  return !!id && id === process.env.MOTHER_COMPANY_ID;
}

function pickStringFields(obj, keys) {
  const out = {};
  for (const k of keys) {
    const v = obj?.[k];
    if (typeof v === "string" && v.length > 0) out[k] = v;
  }
  return out;
}

// Express middleware: looks up the requester's company once and caches
// it on req.user.companyId so downstream middleware (rate limiters keyed
// on tenant, tenant-scoped queries) can read it synchronously.
function attachCompany() {
  return async function attachCompanyMiddleware(req, res, next) {
    try {
      if (req.user && !req.user.companyId) {
        req.user.companyId = await getRequesterCompanyId(req);
      }
    } catch (_) {
      // best-effort — leave companyId undefined and let downstream decide
    }
    next();
  };
}

module.exports = {
  getRequesterCompanyId,
  isMotherCompany,
  pickStringFields,
  attachCompany,
};
