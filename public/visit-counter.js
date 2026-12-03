'use strict';

const visitCounter = (() => {
  const footer = document.getElementById('cinema-footer');
  const counter = document.getElementById('visitor-count');
  const number = document.getElementById('visitor-total');
  const presence = document.getElementById('visitor-presence');
  const onlineNumber = document.getElementById('visitor-online');
  const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
  const visitId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')).join('');
  let registered = false, watching = false, offersPresence = false, useSocket = false, hasConnected = false;
  let pageActive = true;
  let subscribed = false;
  let feed, reconnectTimer, socketTimeout;
  let loadingTotal = false;
  let total = null;

  function canShow() {
    return watching && pageActive && !document.hidden && !portrait.matches;
  }

  function paint() {
    if (!canShow() || total === null) return;
    const label = total.toLocaleString();
    if (number.textContent !== label) number.textContent = label;
    counter.hidden = false;
  }

  function updateTotal(count) {
    if (!Number.isSafeInteger(count) || count < 0) return;
    total = Math.max(total ?? count, count);
    paint();
  }

  async function loadTotal() {
    if (loadingTotal || total !== null) return;
    loadingTotal = true;
    try {
      const response = await fetch('/api/visitors/live', {signal:AbortSignal.timeout?.(5000)});
      if (!response.ok) return;
      const value = (await response.text()).match(/^data: (\d+)$/m)?.[1];
      if (value !== undefined) updateTotal(Number(value));
    } catch { /* The live connection can still provide the total. */ }
    finally { loadingTotal = false; }
  }

  function waitForSocket(socket) {
    clearTimeout(socketTimeout);
    socketTimeout = setTimeout(() => {
      if (feed !== socket) return;
      feed = null;
      useSocket = false;
      presence.hidden = true;
      socket.close();
      syncFeed();
    }, 4000);
  }

  function updateSubscription(socket) {
    const visible = canShow();
    if (socket.readyState !== WebSocket.OPEN || subscribed === visible) return;
    subscribed = visible;
    socket.send(visible ? 'watch' : 'unwatch');
    if (visible) waitForSocket(socket);
    else clearTimeout(socketTimeout);
  }

  function syncFeed() {
    clearTimeout(reconnectTimer);
    const visible = canShow();
    if (visible) {
      footer.hidden = false;
      paint();
      if (total === null) loadTotal();
    } else presence.hidden = true;
    if (!registered || !pageActive || (!useSocket && !visible)) {
      const previous = feed;
      feed = null;
      clearTimeout(socketTimeout);
      previous?.close();
      return;
    }
    if (feed) {
      if (useSocket) updateSubscription(feed);
      return;
    }
    const url = new URL('/api/visitors/live', location.origin);
    if (offersPresence) url.searchParams.set('presence', '1');
    let source;
    if (useSocket) {
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      subscribed = canShow();
      url.searchParams.set('watch', subscribed ? '1' : '0');
      try { source = new WebSocket(url); }
      catch {
        useSocket = false;
        syncFeed();
        return;
      }
      source.onopen = () => {
        if (feed !== source) return;
        hasConnected = true;
        if (subscribed) waitForSocket(source);
        else clearTimeout(socketTimeout);
        updateSubscription(source);
      };
      source.onclose = () => {
        if (feed !== source) return;
        clearTimeout(socketTimeout);
        feed = null;
        presence.hidden = true;
        if (!hasConnected) useSocket = false;
        reconnectTimer = setTimeout(syncFeed, hasConnected ? 1000 + Math.random() * 2000 : 0);
      };
    } else {
      source = new EventSource(url);
      source.onerror = () => {
        if (feed !== source || source.readyState !== EventSource.CLOSED) return;
        feed = null;
        reconnectTimer = setTimeout(syncFeed, 5000);
      };
    }
    feed = source;
    if (useSocket) waitForSocket(source);
    source.onmessage = event => {
      if (feed !== source) return;
      let snapshot;
      try { snapshot = JSON.parse(event.data); }
      catch { return; }
      const count = snapshot?.count ?? snapshot;
      if (!Number.isSafeInteger(count) || count < 0) return;
      if (canShow()) {
        const online = snapshot?.online;
        presence.hidden = !Number.isSafeInteger(online) || online < 0;
        if (!presence.hidden) {
          clearTimeout(socketTimeout);
          onlineNumber.textContent = online.toLocaleString();
        }
      }
      updateTotal(count);
    };
  }

  async function registerVisit() {
    if (location.protocol === 'file:') return;
    try {
      const response = await fetch('/api/visitors', {
        method:'POST', headers:{'Content-Type':'application/json', Prefer:'return=minimal'},
        body:JSON.stringify({visitor:visitId}), keepalive:true, signal:AbortSignal.timeout?.(8000)
      });
      registered = response.ok;
      offersPresence = response.headers.get('X-Visitor-Feed') === 'websocket';
      useSocket = offersPresence && typeof WebSocket === 'function';
    } catch { /* Retry with the same ID after a network failure. */ }
    if (registered) syncFeed();
    else setTimeout(registerVisit, 30000);
  }

  function hide() {
    watching = false;
    footer.hidden = true;
    syncFeed();
  }
  function show() {
    if (watching) return;
    watching = true;
    syncFeed();
  }
  document.addEventListener('visibilitychange', syncFeed);
  portrait.addEventListener('change', syncFeed);
  window.addEventListener('pagehide', () => {
    pageActive = false;
    syncFeed();
  });
  window.addEventListener('pageshow', () => {
    pageActive = true;
    syncFeed();
  });
  registerVisit();
  return {hide, show};
})();
