"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const endpoint = String(window.AMONG_US_API_URL ?? "").replace(/\/+$/, "");
  let roomCode = "";
  let playerId = "";
  let token = "";
  let socket;
  let reconnectTimer;
  let reconnectAttempts = 0;
  let intentionalClose = false;

  function setStatus(message) {
    $("friendsStatus").textContent = message;
  }

  function send(type, payload = {}) {
    if (socket?.readyState !== WebSocket.OPEN) {
      if (type !== "move") window.amongGame?.showMessage("Connection lost. Rejoining the room…");
      return false;
    }
    socket.send(JSON.stringify({ type, ...payload }));
    return true;
  }

  async function request(path, body) {
    if (!endpoint) throw new Error("Private rooms are not configured on this website yet.");
    const response = await fetch(`${endpoint}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The room request failed.");
    return result;
  }

  function selectedColor() {
    const buttons = [...document.querySelectorAll("#swatches button")];
    return Math.max(0, buttons.findIndex((button) => button.classList.contains("selected")));
  }

  function playerDetails() {
    return {
      name: $("playerName").value.trim(),
      color: selectedColor(),
    };
  }

  async function enterRoom(path, body) {
    $("createRoomButton").disabled = true;
    $("joinRoomButton").disabled = true;
    setStatus("Connecting to your private room…");
    try {
      const credentials = await request(path, body);
      roomCode = credentials.code;
      playerId = credentials.playerId;
      token = credentials.token;
      intentionalClose = false;
      $("friendsModal").hidden = true;
      $("lobby").hidden = false;
      $("searchTitle").textContent = "Connecting to private room";
      $("roomCodeDisplay").textContent = `ROOM CODE: ${roomCode}`;
      $("lobbyMeter").hidden = true;
      $("onlineStart").hidden = true;
      connectSocket();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The room request failed.");
    } finally {
      $("createRoomButton").disabled = false;
      $("joinRoomButton").disabled = false;
    }
  }

  function connectSocket() {
    if (!endpoint || !token || !roomCode) return;
    clearTimeout(reconnectTimer);
    const socketEndpoint = endpoint.replace(/^http/, "ws");
    const connection = new WebSocket(`${socketEndpoint}/api/rooms/${roomCode}/socket`);
    socket = connection;
    connection.addEventListener("open", () => {
      if (socket === connection) connection.send(JSON.stringify({ type: "authenticate", token }));
    });
    connection.addEventListener("message", (event) => {
      if (socket !== connection) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      handleMessage(message);
    });
    connection.addEventListener("close", () => {
      if (socket !== connection || intentionalClose || !token) return;
      if (reconnectAttempts >= 5) {
        window.amongGame?.showMessage("Connection lost. Return to the main menu and rejoin the private room.");
        return;
      }
      const delay = Math.min(1000 * (2 ** reconnectAttempts), 10000);
      reconnectAttempts++;
      $("roomStatus").textContent = "Connection interrupted. Reconnecting…";
      if ($("lobby").hidden) window.amongGame?.showMessage("Connection interrupted. Reconnecting…");
      reconnectTimer = setTimeout(connectSocket, delay);
    });
    connection.addEventListener("error", () => {
      if (socket !== connection) return;
      $("roomStatus").textContent = "Unable to connect. Check the room server and try again.";
      if ($("lobby").hidden) window.amongGame?.showMessage("Unable to reach the private room server.");
    });
  }

  function renderLobby(state) {
    $("searchTitle").textContent = state.status === "waiting" ? "Private Room Lobby" : "Among Us Match";
    $("roomCodeDisplay").textContent = `ROOM CODE: ${state.code}`;
    $("lobbyMeter").hidden = true;
    const grid = $("botgrid");
    grid.replaceChildren();
    for (const player of state.players) {
      const cell = document.createElement("div");
      cell.className = `botcell${player.connected ? "" : " waiting"}`;
      cell.style.setProperty("--c", player.color);
      const suit = document.createElement("i");
      const label = document.createElement("span");
      label.textContent = `${player.name}${player.id === state.hostId ? " · Host" : ""}`;
      cell.append(suit, label);
      grid.append(cell);
    }
    const connected = state.players.filter((player) => player.connected).length;
    $("roomStatus").textContent = state.status === "waiting"
      ? `${connected} of ${state.players.length} players connected · ${state.players.length}/10 slots`
      : "";
    $("onlineStart").hidden = state.hostId !== playerId || state.status !== "waiting";
    $("onlineStart").disabled = connected < 2;
  }

  function applyState(message) {
    if (message.state && message.private) {
      window.amongGame?.applyOnlineState(message.state, message.private, playerId);
    }
  }

  function handleMessage(message) {
    switch (message.type) {
      case "auth-required":
        break;
      case "authenticated":
        playerId = message.playerId;
        roomCode = message.code;
        reconnectAttempts = 0;
        break;
      case "room-state":
        renderLobby(message.state);
        break;
      case "started":
        applyState(message);
        $("lobby").hidden = true;
        $("hud").classList.add("show");
        break;
      case "snapshot":
        applyState(message);
        break;
      case "meeting-started":
        applyState(message);
        window.amongGame?.openOnlineMeeting(message.state, message.private, playerId);
        break;
      case "meeting-result":
        window.amongGame?.showOnlineMeetingResult(message);
        break;
      case "task-accepted":
        window.amongGame?.acceptOnlineTask(message.taskId);
        break;
      case "task-completed":
        window.amongGame?.completeOnlineTask(message.taskId);
        break;
      case "vote-accepted":
        window.amongGame?.acceptOnlineVote();
        break;
      case "match-finished":
        window.amongGame?.finishOnlineMatch(message);
        break;
      case "error":
        if (!$("friendsModal").hidden) setStatus(message.message);
        else window.amongGame?.showMessage(message.message);
        break;
      default:
        break;
    }
  }

  function leaveRoom() {
    intentionalClose = true;
    clearTimeout(reconnectTimer);
    if (socket?.readyState === WebSocket.OPEN) send("leave");
    socket?.close(1000, "Left room");
    socket = undefined;
    token = "";
    roomCode = "";
    playerId = "";
    $("lobby").hidden = true;
    $("friendsModal").hidden = true;
    $("menu").hidden = false;
    window.amongGame?.leaveOnlineMatch();
  }

  $("friendsButton").addEventListener("click", () => {
    setStatus("");
    $("menu").hidden = true;
    $("friendsModal").hidden = false;
  });
  $("friendsBack").addEventListener("click", () => {
    $("friendsModal").hidden = true;
    $("menu").hidden = false;
  });
  $("createRoomButton").addEventListener("click", () => {
    void enterRoom("/api/rooms", playerDetails());
  });
  $("joinRoomButton").addEventListener("click", () => {
    const code = $("roomCodeInput").value.trim().toUpperCase();
    $("roomCodeInput").value = code;
    if (!/^[A-Z]{6}$/.test(code)) {
      setStatus("Enter a valid six-letter room code.");
      return;
    }
    void enterRoom(`/api/rooms/${code}/join`, playerDetails());
  });
  $("roomCodeInput").addEventListener("input", (event) => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6);
  });
  $("onlineStart").addEventListener("click", () => send("start"));
  $("cancel").addEventListener("click", leaveRoom);

  window.amongMultiplayer = {
    send,
    leave: leaveRoom,
    get playerId() {
      return playerId;
    },
  };
})();
