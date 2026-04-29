// socket.js
import io from "socket.io-client";

const socketURL =
  process.env.NODE_ENV === "production"
    ? window.location.hostname
    : "http://localhost:5005";

const socket = io.connect(socketURL, {
  secure: true,
  autoConnect: true,
  transports: ["websocket", "polling"],
});

socket.on("connect_error", (err) => {
  console.error("Socket connection error:", err);
});

export default socket;
