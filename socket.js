// Socket.io server setup with JWT auth + per-project rooms.
//
// Clients connect with their session JWT (query string `token=...` or
// the same `token` cookie used by HTTP routes). The server emits
// translation progress events to `project:${projectId}` rooms; clients
// join that room via `join:project` after authenticating.
//
// In a multi-process deployment (API + dedicated worker), this works
// only as long as the worker shares the API's process. When workers
// move out (see worker.js), progress events should be relayed via the
// socket.io Redis adapter — documented as TODO in the next-steps.

const socketIOServer = require("socket.io");
const jwt = require("jsonwebtoken");
const cookieLib = require("cookie");
const keys = require("./config/keys");
const { logger } = require("./utils/log");
const { getRequesterCompanyId } = require("./utils/authz");

let io;

function extractTokenFromHandshake(handshake) {
  if (handshake.auth?.token) return handshake.auth.token;
  if (handshake.query?.token) return handshake.query.token;
  const cookieHeader = handshake.headers?.cookie;
  if (cookieHeader) {
    try {
      const parsed = cookieLib.parse(cookieHeader);
      return parsed.token || null;
    } catch (_) {
      return null;
    }
  }
  return null;
}

function init(server) {
  io = socketIOServer(server, {
    cors: {
      origin: ["http://localhost:5173", "https://app.locaitra.com"],
      methods: ["GET", "POST"],
      allowedHeaders: ["*"],
      credentials: true,
    },
  });

  // Auth middleware — accept the connection unconditionally, but
  // attach req.user only when the JWT is valid. Privileged events
  // (join:project) check `socket.user` and reject when null. Reasoning:
  // the React client opens its socket at app load, before the user has
  // a session cookie. Rejecting at handshake creates an infinite
  // reconnect loop that spams the console. Letting them connect
  // anonymously and gating per-event is the standard pattern.
  io.use((socket, next) => {
    const token = extractTokenFromHandshake(socket.handshake);
    if (!token) {
      socket.user = null;
      return next();
    }
    jwt.verify(token, keys.secretOrKey, (err, decoded) => {
      if (err) {
        socket.user = null; // bad/expired token — still allow connect
      } else {
        socket.user = decoded;
      }
      next();
    });
  });

  io.on("connection", (socket) => {
    logger.debug(
      { userId: socket.user?.id || null, authed: !!socket.user },
      "socket: connected"
    );

    // join:project — client requests live progress for a project. We
    // verify the requester actually belongs to that project's tenant
    // before adding them to the room.
    socket.on("join:project", async (projectId, ack) => {
      try {
        if (!socket.user) {
          if (ack) ack({ ok: false, error: "auth required" });
          return;
        }
        if (!projectId || typeof projectId !== "string") {
          if (ack) ack({ ok: false, error: "projectId required" });
          return;
        }
        // Build a minimal req-shape so getRequesterCompanyId works.
        const req = { user: { _id: socket.user.id } };
        const requesterCompanyId = await getRequesterCompanyId(req);
        const Project = require("./models/Project");
        const project = await Project.findById(projectId, { company: 1 }).lean();
        if (!project) {
          if (ack) ack({ ok: false, error: "project not found" });
          return;
        }
        const isMother =
          requesterCompanyId === process.env.MOTHER_COMPANY_ID;
        if (
          !isMother &&
          requesterCompanyId !== String(project.company)
        ) {
          if (ack) ack({ ok: false, error: "forbidden" });
          return;
        }
        socket.join(`project:${projectId}`);
        if (ack) ack({ ok: true, room: `project:${projectId}` });
      } catch (err) {
        logger.warn({ err: err.message }, "socket: join:project failed");
        if (ack) ack({ ok: false, error: err.message });
      }
    });

    socket.on("leave:project", (projectId) => {
      if (projectId) socket.leave(`project:${projectId}`);
    });

    socket.on("disconnect", () => {
      logger.debug({ userId: socket.user?.id }, "socket: disconnected");
    });
  });

  io.engine.on("connection_error", (err) => {
    logger.warn({ err: err.message }, "socket.io connection error");
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error("Socket.io not initialized");
  }
  return io;
}

// Convenience: emit a translate_ai progress event to the project room.
// Safe to call even when getIO() throws (e.g. in a dedicated worker
// process that doesn't host the HTTP server) — we just no-op.
function emitProjectProgress(projectId, event, payload) {
  try {
    if (!io) return false;
    io.to(`project:${projectId}`).emit(event, {
      projectId: String(projectId),
      at: new Date().toISOString(),
      ...payload,
    });
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  init,
  getIO,
  emitProjectProgress,
};
