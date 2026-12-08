"use strict";

window.AMONG_US_API_URL ??= ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://127.0.0.1:8787"
  : "https://among-us-private-multiplayer.amongmulti.workers.dev";
