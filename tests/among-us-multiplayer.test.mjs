import assert from "node:assert/strict";
import { after, test } from "node:test";

const api = process.env.AMONG_US_API_URL ?? "http://127.0.0.1:8787";
const origin = process.env.AMONG_US_ORIGIN ?? "http://127.0.0.1:3001";
const sockets = [];

async function post(path, body) {
  const response = await fetch(`${api}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  const data = await response.json();
  assert.equal(response.ok, true, data.error);
  return data;
}

function waitFor(client, predicate, timeout = 5000) {
  const index = client.messages.findIndex(predicate);
  if (index >= 0) return Promise.resolve(client.messages.splice(index, 1)[0]);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.waiters = client.waiters.filter((waiter) => waiter !== waiterEntry);
      reject(new Error("Timed out waiting for a multiplayer message."));
    }, timeout);
    const waiterEntry = {
      predicate,
      resolve(message) {
        clearTimeout(timer);
        resolve(message);
      },
    };
    client.waiters.push(waiterEntry);
  });
}

async function connect(credentials) {
  const socketUrl = api.replace(/^http/, "ws") + `/api/rooms/${credentials.code}/socket`;
  const socket = new WebSocket(socketUrl);
  sockets.push(socket);
  const client = { socket, messages: [], waiters: [] };
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const waiterIndex = client.waiters.findIndex((waiter) => waiter.predicate(message));
    if (waiterIndex >= 0) client.waiters.splice(waiterIndex, 1)[0].resolve(message);
    else client.messages.push(message);
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("WebSocket connection failed.")), { once: true });
  });
  socket.send(JSON.stringify({ type: "authenticate", token: credentials.token }));
  await waitFor(client, (message) => message.type === "authenticated");
  return client;
}

after(() => {
  for (const socket of sockets) {
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close();
  }
});

test("private rooms authenticate, restrict starting, and synchronize server state", async () => {
  const hostCredentials = await post("/api/rooms", { name: "Host", color: 0 });
  const guestCredentials = await post(`/api/rooms/${hostCredentials.code}/join`, { name: "Guest", color: 1 });
  const host = await connect(hostCredentials);
  const guest = await connect(guestCredentials);

  guest.socket.send(JSON.stringify({ type: "start" }));
  const denied = await waitFor(guest, (message) => message.type === "error");
  assert.match(denied.message, /Only the room host/);

  const hostStarted = waitFor(host, (message) => message.type === "started");
  const guestStarted = waitFor(guest, (message) => message.type === "started");
  host.socket.send(JSON.stringify({ type: "start" }));
  const [hostMatch, guestMatch] = await Promise.all([hostStarted, guestStarted]);
  assert.equal(hostMatch.state.players.some((player) => "role" in player), false);
  assert.equal(guestMatch.state.players.some((player) => "role" in player), false);
  assert.equal([hostMatch.private.role, guestMatch.private.role].filter((role) => role === "impostor").length, 1);
  assert.equal(hostMatch.private.tasks.length + guestMatch.private.tasks.length, 3);

  const currentHost = hostMatch.state.players.find((player) => player.id === hostCredentials.playerId);
  const moved = waitFor(guest, (message) =>
    message.type === "snapshot" &&
    message.state.players.find((player) => player.id === hostCredentials.playerId)?.y !== currentHost.y);
  await new Promise((resolve) => setTimeout(resolve, 220));
  host.socket.send(JSON.stringify({ type: "move", dx: 0, dy: 1 }));
  const movement = await moved;
  assert.notEqual(
    movement.state.players.find((player) => player.id === hostCredentials.playerId).y,
    currentHost.y,
  );

  const guestPosition = movement.state.players.find((player) => player.id === guestCredentials.playerId);
  const meetingHost = waitFor(host, (message) => message.type === "meeting-started");
  const meetingGuest = waitFor(guest, (message) => message.type === "meeting-started");
  await new Promise((resolve) => setTimeout(resolve, 220));
  guest.socket.send(JSON.stringify({ type: "move", dx: 1, dy: 0 }));
  await waitFor(host, (message) =>
    message.type === "snapshot" &&
    message.state.players.find((player) => player.id === guestCredentials.playerId)?.x > guestPosition.x);
  guest.socket.send(JSON.stringify({ type: "call-meeting" }));
  await Promise.all([meetingHost, meetingGuest]);

  const hostMeetingResult = waitFor(host, (message) => message.type === "meeting-result");
  const guestMeetingResult = waitFor(guest, (message) => message.type === "meeting-result");
  const hostFinished = waitFor(host, (message) => message.type === "match-finished");
  const guestFinished = waitFor(guest, (message) => message.type === "match-finished");
  await new Promise((resolve) => setTimeout(resolve, 60));
  host.socket.send(JSON.stringify({ type: "vote", targetId: guestCredentials.playerId }));
  guest.socket.send(JSON.stringify({ type: "vote", targetId: null }));
  const [hostResult, guestResult, hostEnd, guestEnd] = await Promise.all([
    hostMeetingResult,
    guestMeetingResult,
    hostFinished,
    guestFinished,
  ]);
  assert.equal(hostResult.ejected?.id, guestCredentials.playerId);
  assert.equal(guestResult.ejected?.id, guestCredentials.playerId);
  assert.equal(hostEnd.winner, guestEnd.winner);
});
