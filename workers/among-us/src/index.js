import { DurableObject } from "cloudflare:workers";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const MAX_PLAYERS = 10;
const ROOM_IDLE_MS = 30 * 60 * 1000;
const DISCONNECT_GRACE_MS = 90 * 1000;
const MEETING_MS = 25 * 1000;
const MOVE_INTERVAL_MS = 180;
const MOVE_BROADCAST_MS = 100;
const MOVE_SPEED = 185;
const TILE = 48;
const COLUMNS = 36;
const ROWS = 24;
const COLORS = [
  "#e34d54", "#4d81e5", "#63ce8c", "#f2b747", "#a27ad7",
  "#ef85b0", "#50c6d2", "#ed9255", "#dce4e9", "#7d8c9d",
];
const TASKS = [
  { id: "Repair Electrical Wiring", room: "Electrical", x: 216, y: 792, type: "wire" },
  { id: "Upload Navigation Data", room: "Navigation", x: 1560, y: 216, type: "hold" },
  { id: "Calibrate Reactor Core", room: "Reactor", x: 168, y: 168, type: "sequence" },
  { id: "Verify Crew ID", room: "Admin", x: 888, y: 552, type: "sequence" },
  { id: "Refill Supply Tanks", room: "Storage", x: 744, y: 1032, type: "hold" },
  { id: "Reconnect Shield Circuits", room: "Shields", x: 1512, y: 1032, type: "wire" },
  { id: "Run Medical Diagnostics", room: "MedBay", x: 216, y: 552, type: "sequence" },
  { id: "Recharge Weapons System", room: "Weapons", x: 1560, y: 600, type: "hold" },
];
const ROOMS = [
  { x: 13, y: 2, w: 10, h: 6 }, { x: 27, y: 3, w: 7, h: 6 },
  { x: 25, y: 11, w: 9, h: 5 }, { x: 25, y: 19, w: 8, h: 4 },
  { x: 14, y: 16, w: 9, h: 7 }, { x: 13, y: 10, w: 7, h: 4 },
  { x: 3, y: 15, w: 8, h: 7 }, { x: 2, y: 2, w: 8, h: 7 },
  { x: 3, y: 10, w: 6, h: 3 },
];
const CORRIDORS = [
  [10, 4, 3, 2], [23, 4, 4, 2], [16, 8, 2, 2], [6, 9, 2, 1],
  [6, 13, 2, 2], [11, 17, 3, 2], [16, 14, 2, 2], [23, 20, 2, 2],
  [29, 9, 2, 2], [29, 16, 2, 3], [9, 11, 4, 2], [20, 11, 5, 2],
];
const WALKABLE = buildWalkableGrid();

function buildWalkableGrid() {
  const grid = Array.from({ length: ROWS }, () => Array(COLUMNS).fill(false));
  for (const { x, y, w, h } of [...ROOMS, ...CORRIDORS]) {
    for (let row = y; row < y + h; row++) {
      for (let column = x; column < x + w; column++) grid[row][column] = true;
    }
  }
  return grid;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function randomString(length, alphabet) {
  const values = new Uint8Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomIndex(max) {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0] % max;
}

async function hashToken(token) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function cleanName(value) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16);
}

function validCode(value) {
  return typeof value === "string" && /^[A-Z]{6}$/.test(value);
}

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function corsHeaders(origin, env) {
  const headers = {
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "600",
    vary: "Origin",
  };
  if (origin && allowedOrigins(env).includes(origin)) {
    headers["access-control-allow-origin"] = origin;
  }
  return headers;
}

function withCors(response, origin, env) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(origin, env))) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function readJson(request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 2048) return null;
  const text = await request.text();
  if (text.length > 2048) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function rateLimit(env, ip, action) {
  const settings = action === "create"
    ? { limit: 4, windowMs: 10 * 60 * 1000 }
    : action === "join"
      ? { limit: 12, windowMs: 10 * 60 * 1000 }
      : { limit: 30, windowMs: 60 * 1000 };
  const id = env.LIMITS.idFromName(`${ip}:${action}`);
  const response = await env.LIMITS.get(id).fetch("https://rate-limit/check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...settings }),
  });
  return response.json();
}

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const cors = corsHeaders(origin, env);

    if (request.method === "OPTIONS") {
      if (origin && !allowedOrigins(env).includes(origin)) return json({ error: "Origin not allowed." }, 403);
      return new Response(null, { status: 204, headers: cors });
    }

    if (origin && !allowedOrigins(env).includes(origin)) {
      return withCors(json({ error: "Origin not allowed." }, 403), origin, env);
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return withCors(json({ ok: true }), origin, env);
    }

    const socketMatch = url.pathname.match(/^\/api\/rooms\/([A-Z]{6})\/socket$/);
    if (socketMatch && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const ip = request.headers.get("CF-Connecting-IP") ?? "local";
      const limit = await rateLimit(env, ip, "socket");
      if (!limit.allowed) return withCors(json({ error: "Too many connection attempts. Try again shortly." }, 429), origin, env);
      const id = env.ROOMS.idFromName(socketMatch[1]);
      return env.ROOMS.get(id).fetch(request);
    }

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const ip = request.headers.get("CF-Connecting-IP") ?? "local";
      const limit = await rateLimit(env, ip, "create");
      if (!limit.allowed) return withCors(json({ error: "Room creation is rate-limited. Try again later." }, 429), origin, env);
      const body = await readJson(request);
      const name = cleanName(body?.name);
      const color = Number(body?.color);
      if (!name || !Number.isInteger(color) || color < 0 || color >= COLORS.length) {
        return withCors(json({ error: "Enter a player name and choose a suit color." }, 400), origin, env);
      }

      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomString(6, CODE_ALPHABET);
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        const response = await stub.fetch("https://room/internal/claim", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, name, color }),
        });
        if (response.status === 201) return withCors(response, origin, env);
        if (response.status !== 409) return withCors(response, origin, env);
      }
      return withCors(json({ error: "Could not reserve a room code. Try again." }, 503), origin, env);
    }

    const joinMatch = url.pathname.match(/^\/api\/rooms\/([A-Z]{6})\/join$/);
    if (joinMatch && request.method === "POST") {
      const ip = request.headers.get("CF-Connecting-IP") ?? "local";
      const limit = await rateLimit(env, ip, "join");
      if (!limit.allowed) return withCors(json({ error: "Too many join attempts. Try again later." }, 429), origin, env);
      const body = await readJson(request);
      const name = cleanName(body?.name);
      const color = Number(body?.color);
      if (!name || !Number.isInteger(color) || color < 0 || color >= COLORS.length) {
        return withCors(json({ error: "Enter a player name and choose a suit color." }, 400), origin, env);
      }
      const stub = env.ROOMS.get(env.ROOMS.idFromName(joinMatch[1]));
      const response = await stub.fetch("https://room/internal/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, color }),
      });
      return withCors(response, origin, env);
    }

    return withCors(json({ error: "Not found." }, 404), origin, env);
  },
};

export default worker;

export class RateLimitDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS rate_windows (action TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL)",
    );
  }

  async fetch(request) {
    if (request.method !== "POST") return json({ error: "Not found." }, 404);
    const body = await request.json();
    const now = Date.now();
    const windowStart = Math.floor(now / body.windowMs) * body.windowMs;
    const row = this.ctx.storage.sql.exec(
      "SELECT window_start, attempts FROM rate_windows WHERE action = ?",
      body.action,
    ).toArray()[0];
    const attempts = row?.window_start === windowStart ? row.attempts : 0;
    if (attempts >= body.limit) return json({ allowed: false });
    this.ctx.storage.sql.exec(
      "INSERT INTO rate_windows (action, window_start, attempts) VALUES (?, ?, 1) " +
      "ON CONFLICT(action) DO UPDATE SET window_start = excluded.window_start, attempts = ?",
      body.action,
      windowStart,
      attempts + 1,
    );
    return json({ allowed: true });
  }
}

export class AmongUsRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT NOT NULL)",
    );
    const row = ctx.storage.sql.exec("SELECT value FROM room_state WHERE id = 1").toArray()[0];
    this.room = row ? JSON.parse(row.value) : null;
    this.lastPersistAt = 0;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/internal/claim") && request.method === "POST") return this.claim(await request.json());
    if (url.pathname.endsWith("/internal/join") && request.method === "POST") return this.join(await request.json());
    if (url.pathname.endsWith("/socket") && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      return this.openSocket();
    }
    return json({ error: "Not found." }, 404);
  }

  async claim(body) {
    if (!validCode(body.code) || !cleanName(body.name) ||
        !Number.isInteger(body.color) || body.color < 0 || body.color >= COLORS.length) {
      return json({ error: "Invalid room request." }, 400);
    }
    if (this.room && Date.now() - this.room.lastActivity < ROOM_IDLE_MS) return json({ error: "Room code is taken." }, 409);
    if (this.room) await this.resetRoom();

    const playerId = crypto.randomUUID();
    const token = randomToken();
    const now = Date.now();
    this.room = {
      code: body.code,
      hostId: playerId,
      status: "waiting",
      createdAt: now,
      lastActivity: now,
      players: [{
        id: playerId,
        tokenHash: await hashToken(token),
        name: cleanName(body.name),
        color: COLORS[body.color],
        x: 18 * TILE,
        y: 5 * TILE,
        dir: 1,
        walk: 0,
        alive: true,
        connected: false,
        disconnectedAt: null,
        role: null,
        taskIds: [],
        completedTaskIds: [],
        activeTaskId: null,
        emergencyUsed: false,
        lastMoveAt: now,
        lastActionAt: 0,
        lastPersistedMoveAt: now,
        killReadyAt: now,
      }],
      tasks: [],
      bodies: [],
      completedTasks: 0,
      totalTasks: 0,
      meeting: null,
      revealedRoles: {},
      result: null,
    };
    this.persist();
    await this.ctx.storage.setAlarm(now + ROOM_IDLE_MS);
    return json({ code: body.code, playerId, token }, 201);
  }

  async join(body) {
    if (!this.room || Date.now() - this.room.lastActivity >= ROOM_IDLE_MS) {
      return json({ error: "That room is unavailable. Check the code or create a new room." }, 404);
    }
    if (this.room.status !== "waiting") return json({ error: "That match has already started." }, 409);
    this.removeExpiredPlayers();
    if (this.room.players.length >= MAX_PLAYERS) return json({ error: "This room is full (10 players maximum)." }, 409);
    const name = cleanName(body.name);
    const colorIndex = Number(body.color);
    if (!name || !Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= COLORS.length) {
      return json({ error: "Enter a player name and choose a suit color." }, 400);
    }
    const playerId = crypto.randomUUID();
    const token = randomToken();
    const now = Date.now();
    this.room.players.push({
      id: playerId,
      tokenHash: await hashToken(token),
      name,
      color: COLORS[colorIndex],
      x: 18 * TILE,
      y: 5 * TILE,
      dir: 1,
      walk: 0,
      alive: true,
      connected: false,
      disconnectedAt: null,
      role: null,
      taskIds: [],
      completedTaskIds: [],
      activeTaskId: null,
      emergencyUsed: false,
      lastMoveAt: now,
      lastActionAt: 0,
      lastPersistedMoveAt: now,
      killReadyAt: now,
    });
    this.room.lastActivity = now;
    this.persist();
    await this.ctx.storage.setAlarm(now + ROOM_IDLE_MS);
    return json({ code: this.room.code, playerId, token }, 201);
  }

  async openSocket() {
    if (!this.room || Date.now() - this.room.lastActivity >= ROOM_IDLE_MS) {
      if (this.room) await this.resetRoom();
      return json({ error: "Room not found." }, 404);
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: null, connectedAt: Date.now() });
    server.send(JSON.stringify({ type: "auth-required" }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket, rawMessage) {
    if (typeof rawMessage !== "string" || rawMessage.length > 4096) {
      socket.close(1009, "Invalid message");
      return;
    }
    let message;
    try {
      message = JSON.parse(rawMessage);
    } catch {
      socket.close(1008, "Invalid message");
      return;
    }
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      socket.close(1008, "Invalid message");
      return;
    }
    const attachment = socket.deserializeAttachment() ?? { playerId: null };
    if (!attachment.playerId) {
      await this.authenticate(socket, message);
      return;
    }
    const player = this.room?.players.find((entry) => entry.id === attachment.playerId);
    if (!player || typeof message.type !== "string") {
      socket.close(1008, "Invalid session");
      return;
    }
    const now = Date.now();
    this.room.lastActivity = now;
    if (message.type !== "move" && now - player.lastActionAt < 45) {
      this.send(socket, { type: "error", message: "Please wait before sending another action." });
      return;
    }
    if (message.type !== "move") player.lastActionAt = now;

    switch (message.type) {
      case "start":
        this.startMatch(socket, player);
        break;
      case "move":
        this.movePlayer(player, message, now);
        break;
      case "task-start":
        this.startTask(socket, player, message);
        break;
      case "task-complete":
        this.completeTask(socket, player, message);
        break;
      case "kill":
        this.killPlayer(socket, player, message, now);
        break;
      case "report":
        await this.reportBody(socket, player, message);
        break;
      case "call-meeting":
        await this.callMeeting(socket, player);
        break;
      case "vote":
        await this.castVote(socket, player, message);
        break;
      case "leave":
        await this.leave(socket, player);
        break;
      default:
        this.send(socket, { type: "error", message: "Unsupported room action." });
    }
  }

  async authenticate(socket, message) {
    if (message.type !== "authenticate" || typeof message.token !== "string" || message.token.length !== 64) {
      socket.close(1008, "Authentication required");
      return;
    }
    const tokenHash = await hashToken(message.token);
    const player = this.room?.players.find((entry) => entry.tokenHash === tokenHash);
    if (!player) {
      socket.close(1008, "Invalid room invite");
      return;
    }
    for (const other of this.ctx.getWebSockets()) {
      if (other === socket) continue;
      const attachment = other.deserializeAttachment();
      if (attachment?.playerId === player.id) other.close(4001, "Reconnected");
    }
    player.connected = true;
    player.disconnectedAt = null;
    player.lastSeenAt = Date.now();
    this.room.lastActivity = Date.now();
    socket.serializeAttachment({ playerId: player.id, connectedAt: Date.now() });
    this.send(socket, { type: "authenticated", playerId: player.id, code: this.room.code });
    if (["playing", "meeting", "finished"].includes(this.room.status)) {
      this.send(socket, {
        type: "started",
        state: this.publicState(),
        private: this.privateState(player),
      });
      if (this.room.status === "meeting") {
        this.send(socket, { type: "meeting-started", state: this.publicState(), private: this.privateState(player) });
      }
      if (this.room.status === "finished" && this.room.result) {
        this.send(socket, { type: "match-finished", ...this.room.result });
      }
    } else {
      this.send(socket, { type: "room-state", state: this.publicState() });
    }
    this.broadcastState("room-state");
    this.persist();
  }

  startMatch(socket, player) {
    if (player.id !== this.room.hostId) return this.send(socket, { type: "error", message: "Only the room host can start the match." });
    if (this.room.status !== "waiting") return this.send(socket, { type: "error", message: "This room has already started." });
    const connected = this.room.players.filter((entry) => entry.connected);
    if (connected.length < 2) return this.send(socket, { type: "error", message: "At least two connected players are required." });

    const now = Date.now();
    const roster = [...connected];
    this.room.players = roster;
    const impostor = roster[randomIndex(roster.length)];
    const taskDeck = [...TASKS].sort(() => Math.random() - 0.5);
    this.room.status = "playing";
    this.room.startedAt = now;
    this.room.completedTasks = 0;
    this.room.bodies = [];
    this.room.meeting = null;
    this.room.revealedRoles = {};
    this.room.result = null;
    for (const [index, entry] of roster.entries()) {
      entry.role = entry.id === impostor.id ? "impostor" : "crewmate";
      entry.alive = true;
      entry.emergencyUsed = false;
      entry.x = 18 * TILE + Math.cos(index / roster.length * Math.PI * 2) * 95;
      entry.y = 5 * TILE + Math.sin(index / roster.length * Math.PI * 2) * 68;
      entry.dir = 1;
      entry.walk = 0;
      entry.completedTaskIds = [];
      entry.activeTaskId = null;
      entry.taskIds = entry.role === "crewmate"
        ? [...taskDeck, ...taskDeck].slice((index * 3) % taskDeck.length, (index * 3) % taskDeck.length + 3).map((task) => task.id)
        : [];
      entry.killReadyAt = now + 12000;
    }
    this.room.tasks = roster.flatMap((entry) => entry.taskIds.map((taskId) => ({
      id: taskId,
      assignedTo: entry.id,
      done: false,
    })));
    this.room.totalTasks = this.room.tasks.length;
    for (const entry of roster) {
      const recipient = this.socketFor(entry.id);
      if (recipient) this.send(recipient, {
        type: "started",
        state: this.publicState(),
        private: this.privateState(entry),
      });
    }
    this.broadcastState("snapshot");
    this.persist();
  }

  movePlayer(player, message, now) {
    if (this.room.status !== "playing" || !player.alive) return;
    if (now - player.lastMoveAt < MOVE_INTERVAL_MS) return;
    let dx = Number(message.dx);
    let dy = Number(message.dy);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    dx = Math.max(-1, Math.min(1, dx));
    dy = Math.max(-1, Math.min(1, dy));
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    const elapsed = Math.min(0.25, Math.max(0, (now - player.lastMoveAt) / 1000));
    player.lastMoveAt = now;
    const distance = MOVE_SPEED * elapsed;
    const steps = Math.max(1, Math.ceil(distance / 7));
    for (let index = 0; index < steps; index++) {
      const nextX = player.x + dx * distance / steps;
      const nextY = player.y + dy * distance / steps;
      if (this.canStand(nextX, player.y)) player.x = nextX;
      if (this.canStand(player.x, nextY)) player.y = nextY;
    }
    if (dx) player.dir = Math.sign(dx);
    if (dx || dy) player.walk += elapsed * 13;
    if ((dx === 0 && dy === 0) || now - (this.room.lastBroadcastAt ?? 0) >= MOVE_BROADCAST_MS) {
      this.room.lastBroadcastAt = now;
      this.broadcastState("snapshot");
    }
    if (now - player.lastPersistedMoveAt > 2000) {
      player.lastPersistedMoveAt = now;
      this.persist();
    }
  }

  canStand(x, y) {
    const points = [[-12, -12], [12, -12], [-12, 12], [12, 12]];
    return points.every(([offsetX, offsetY]) => {
      const column = Math.floor((x + offsetX) / TILE);
      const row = Math.floor((y + offsetY) / TILE);
      return Boolean(WALKABLE[row]?.[column]);
    });
  }

  startTask(socket, player, message) {
    if (this.room.status !== "playing" || player.role !== "crewmate" || !player.alive) return;
    const task = this.room.tasks.find((entry) =>
      entry.id === message.taskId && entry.assignedTo === player.id && !entry.done);
    const definition = TASKS.find((entry) => entry.id === message.taskId);
    if (!task || !definition || Math.hypot(player.x - definition.x, player.y - definition.y) > 90) {
      return this.send(socket, { type: "error", message: "That task is unavailable from your current position." });
    }
    player.activeTaskId = task.id;
    player.activeTaskAt = Date.now();
    this.send(socket, { type: "task-accepted", taskId: task.id });
  }

  completeTask(socket, player, message) {
    if (this.room.status !== "playing" || player.role !== "crewmate" || !player.alive ||
        player.activeTaskId !== message.taskId || Date.now() - (player.activeTaskAt ?? 0) < 500) {
      return this.send(socket, { type: "error", message: "The task could not be completed." });
    }
    const task = this.room.tasks.find((entry) =>
      entry.id === message.taskId && entry.assignedTo === player.id && !entry.done);
    const definition = TASKS.find((entry) => entry.id === message.taskId);
    if (!task || !definition || Math.hypot(player.x - definition.x, player.y - definition.y) > 100) {
      return this.send(socket, { type: "error", message: "Move closer to the task before completing it." });
    }
    task.done = true;
    player.completedTaskIds.push(task.id);
    player.activeTaskId = null;
    this.room.completedTasks++;
    this.send(socket, { type: "task-completed", taskId: task.id });
    this.finishIfWon();
    this.broadcastState("snapshot");
    this.persist();
  }

  killPlayer(socket, player, message, now) {
    if (this.room.status !== "playing" || player.role !== "impostor" || !player.alive || now < player.killReadyAt) {
      return this.send(socket, { type: "error", message: "You cannot tag anyone right now." });
    }
    const target = this.room.players.find((entry) => entry.id === message.targetId);
    if (!target || target.role !== "crewmate" || !target.alive || Math.hypot(player.x - target.x, player.y - target.y) > 76) {
      return this.send(socket, { type: "error", message: "That player is not in tagging range." });
    }
    target.alive = false;
    target.disconnectedAt = target.connected ? null : now;
    player.killReadyAt = now + 12000;
    this.room.bodies.push({
      id: crypto.randomUUID(),
      playerId: target.id,
      name: target.name,
      color: target.color,
      x: target.x,
      y: target.y,
    });
    this.finishIfWon();
    this.broadcastState("snapshot");
    this.persist();
  }

  async reportBody(socket, player, message) {
    const body = this.room.bodies.find((entry) => entry.id === message.bodyId);
    if (!body || this.room.status !== "playing" || !player.alive ||
        Math.hypot(player.x - body.x, player.y - body.y) > 100) {
      return this.send(socket, { type: "error", message: "Move closer to a fallen crewmate to report." });
    }
    await this.beginMeeting(player, body);
  }

  async callMeeting(socket, player) {
    if (this.room.status !== "playing" || !player.alive || player.emergencyUsed ||
        Math.hypot(player.x - 18 * TILE, player.y - 4.8 * TILE) > 90) {
      return this.send(socket, { type: "error", message: "An emergency meeting is not available here." });
    }
    player.emergencyUsed = true;
    await this.beginMeeting(player, null);
  }

  async beginMeeting(reporter, body) {
    const now = Date.now();
    this.room.status = "meeting";
    this.room.meeting = {
      id: crypto.randomUUID(),
      reporterId: reporter.id,
      bodyId: body?.id ?? null,
      endsAt: now + MEETING_MS,
      votes: {},
    };
    this.room.players.forEach((player) => { player.activeTaskId = null; });
    await this.ctx.storage.setAlarm(now + MEETING_MS);
    this.broadcastState("meeting-started");
    this.persist();
  }

  async castVote(socket, player, message) {
    if (this.room.status !== "meeting" || !this.room.meeting || !player.alive) return;
    const targetId = message.targetId === null ? null : message.targetId;
    if (targetId !== null && !this.room.players.some((entry) => entry.id === targetId && entry.alive)) {
      return this.send(socket, { type: "error", message: "Choose an active player or skip the vote." });
    }
    if (Object.hasOwn(this.room.meeting.votes, player.id)) {
      return this.send(socket, { type: "error", message: "Your vote has already been submitted." });
    }
    this.room.meeting.votes[player.id] = targetId;
    this.send(socket, { type: "vote-accepted" });
    const alive = this.room.players.filter((entry) => entry.alive);
    if (alive.every((entry) => Object.hasOwn(this.room.meeting.votes, entry.id))) await this.resolveMeeting();
    else this.broadcastState("snapshot");
    this.persist();
  }

  async resolveMeeting() {
    if (this.room.status !== "meeting" || !this.room.meeting) return;
    const counts = new Map();
    for (const vote of Object.values(this.room.meeting.votes)) {
      if (vote !== null) counts.set(vote, (counts.get(vote) ?? 0) + 1);
    }
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const ejectedId = ranked[0] && (!ranked[1] || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;
    let ejected = null;
    if (ejectedId) {
      ejected = this.room.players.find((entry) => entry.id === ejectedId);
      if (ejected) {
        ejected.alive = false;
        this.room.revealedRoles[ejected.id] = ejected.role;
      }
    }
    this.room.meeting = null;
    this.room.status = "playing";
    this.room.players.forEach((player, index) => {
      player.x = 18 * TILE + Math.cos(index / this.room.players.length * Math.PI * 2) * 95;
      player.y = 5 * TILE + Math.sin(index / this.room.players.length * Math.PI * 2) * 68;
      player.activeTaskId = null;
    });
    this.broadcast({
      type: "meeting-result",
      ejected: ejected ? { id: ejected.id, name: ejected.name, role: ejected.role } : null,
    });
    this.finishIfWon();
    this.broadcastState("snapshot");
    await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_MS);
    this.persist();
  }

  finishIfWon() {
    if (this.room.status === "finished") return false;
    const crewAlive = this.room.players.filter((entry) => entry.role === "crewmate" && entry.alive).length;
    const impostorAlive = this.room.players.some((entry) => entry.role === "impostor" && entry.alive);
    let winner = null;
    let reason = "";
    if (!impostorAlive) {
      winner = "crew";
      reason = "The crew identified the impostor.";
    } else if (crewAlive <= 1) {
      winner = "impostor";
      reason = "The impostor took control of the ship.";
    } else if (this.room.completedTasks >= this.room.totalTasks && this.room.totalTasks > 0) {
      winner = "crew";
      reason = "The crew completed the ship tasks.";
    }
    if (!winner) return false;
    this.room.status = "finished";
    const impostor = this.room.players.find((entry) => entry.role === "impostor");
    this.room.result = {
      winner,
      reason,
      impostor: impostor?.name ?? "Unknown",
      roles: this.room.players.map((entry) => ({ id: entry.id, role: entry.role })),
    };
    this.broadcast({ type: "match-finished", ...this.room.result });
    return true;
  }

  async alarm() {
    if (!this.room) return;
    const now = Date.now();
    if (this.room.status === "meeting" && this.room.meeting?.endsAt <= now) await this.resolveMeeting();
    if (this.room && now - this.room.lastActivity >= ROOM_IDLE_MS) {
      await this.resetRoom();
      return;
    }
    let removed = false;
    for (const player of [...this.room.players]) {
      if (!player.connected && player.disconnectedAt && now - player.disconnectedAt >= DISCONNECT_GRACE_MS) {
        this.room.players = this.room.players.filter((entry) => entry.id !== player.id);
        removed = true;
      }
    }
    if (removed && ["playing", "meeting"].includes(this.room.status)) this.finishIfWon();
    if (this.room.players.length === 0) {
      await this.resetRoom();
      return;
    }
    if (!this.room.players.some((player) => player.connected)) {
      await this.ctx.storage.setAlarm(now + DISCONNECT_GRACE_MS);
    } else if (this.room.status !== "meeting") {
      await this.ctx.storage.setAlarm(now + ROOM_IDLE_MS);
    }
    this.persist();
  }

  async webSocketClose(socket, code, reason) {
    const playerId = socket.deserializeAttachment()?.playerId;
    const player = this.room?.players.find((entry) => entry.id === playerId);
    const replacementConnected = playerId && this.ctx.getWebSockets().some((other) =>
      other !== socket &&
      other.readyState === WebSocket.OPEN &&
      other.deserializeAttachment()?.playerId === playerId);
    if (replacementConnected) {
      socket.close();
      return;
    }
    if (player) {
      player.connected = false;
      player.disconnectedAt = Date.now();
      this.room.lastActivity = Date.now();
      if (player.id === this.room.hostId && this.room.status === "waiting") {
        this.room.hostId = this.room.players.find((entry) => entry.connected && entry.id !== player.id)?.id ?? player.id;
      }
      this.broadcastState("room-state");
      await this.ctx.storage.setAlarm(Date.now() + DISCONNECT_GRACE_MS);
      this.persist();
    }
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
  }

  webSocketError(socket) {
    socket.close(1011, "Connection error");
  }

  async leave(socket, player) {
    if (this.room.status === "waiting") {
      this.room.players = this.room.players.filter((entry) => entry.id !== player.id);
      if (player.id === this.room.hostId) this.room.hostId = this.room.players[0]?.id ?? null;
    } else {
      player.connected = false;
      player.disconnectedAt = Date.now();
      player.alive = false;
      this.finishIfWon();
    }
    socket.close(1000, "Left room");
    if (this.room.players.length === 0) await this.resetRoom();
    else {
      this.broadcastState("room-state");
      this.persist();
      await this.ctx.storage.setAlarm(Date.now() + DISCONNECT_GRACE_MS);
    }
  }

  removeExpiredPlayers() {
    const cutoff = Date.now() - DISCONNECT_GRACE_MS;
    this.room.players = this.room.players.filter((player) => player.connected || !player.disconnectedAt || player.disconnectedAt > cutoff);
    if (!this.room.players.some((player) => player.id === this.room.hostId)) this.room.hostId = this.room.players[0]?.id ?? null;
  }

  publicState() {
    const room = this.room;
    return {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      players: room.players.map((player) => ({
        id: player.id,
        name: player.name,
        color: player.color,
        x: Math.round(player.x * 10) / 10,
        y: Math.round(player.y * 10) / 10,
        dir: player.dir,
        walk: Math.round(player.walk * 10) / 10,
        alive: player.alive,
        connected: player.connected,
        revealedRole: room.revealedRoles[player.id] ?? null,
      })),
      bodies: room.bodies.map(({ id, playerId, name, color, x, y }) => ({
        id, playerId, name, color, x, y,
      })),
      completedTasks: room.completedTasks,
      totalTasks: room.totalTasks,
      meeting: room.meeting ? {
        reporterId: room.meeting.reporterId,
        bodyId: room.meeting.bodyId,
        endsAt: room.meeting.endsAt,
        votesReceived: Object.keys(room.meeting.votes).length,
      } : null,
    };
  }

  privateState(player) {
    if (!player.role) return null;
    return {
      role: player.role,
      killReadyAt: player.role === "impostor" ? player.killReadyAt : null,
      emergencyUsed: player.emergencyUsed,
      tasks: player.taskIds.map((id) => {
        const task = TASKS.find((entry) => entry.id === id);
        return { ...task, done: player.completedTaskIds.includes(id) };
      }),
    };
  }

  broadcastState(type) {
    const state = this.publicState();
    for (const socket of this.ctx.getWebSockets()) {
      const playerId = socket.deserializeAttachment()?.playerId;
      const player = this.room?.players.find((entry) => entry.id === playerId);
      if (player) this.send(socket, {
        type,
        state,
        private: this.privateState(player),
      });
    }
  }

  broadcast(message) {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.deserializeAttachment()?.playerId) this.send(socket, message);
    }
  }

  socketFor(playerId) {
    return this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.playerId === playerId);
  }

  send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  persist() {
    if (!this.room) return;
    this.room.lastActivity ??= Date.now();
    this.ctx.storage.sql.exec(
      "INSERT INTO room_state (id, value) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value",
      JSON.stringify(this.room),
    );
    this.lastPersistAt = Date.now();
  }

  async resetRoom() {
    this.room = null;
    this.ctx.storage.sql.exec("DELETE FROM room_state WHERE id = 1");
    await this.ctx.storage.deleteAlarm();
    for (const socket of this.ctx.getWebSockets()) socket.close(1000, "Room expired");
  }
}
