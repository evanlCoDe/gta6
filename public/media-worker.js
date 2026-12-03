'use strict';

// Cache independent byte ranges so a seek or early Start can use a partial download.
const mediaCache = 'gtgta-video-parts-v1';
const partSize = 4 * 1024 * 1024;
const partsPerBatch = 6; // 24 MiB batches align with the server's 48 MiB media parts.
const assetRoot = new URL('assets/', self.registration.scope).href;
const supportedFile = /^(?:downloading|title|studio|opening|rickroll)(?:-(?:720|1440|2160))?\.mp4$/;
const descriptions = new Map();
const inFlight = new Map();
const plans = new Map();
let storageFull = false;
class NativeTransfer extends Error {}

function isClip(url) {
  return url.startsWith(assetRoot) && supportedFile.test(url.slice(assetRoot.length).split('?')[0]);
}

function cacheKey(url, parameter) {
  return url + (url.includes('?') ? '&' : '?') + parameter;
}

async function describe(url) {
  let cache;
  try { cache = await caches.open(mediaCache); }
  catch { throw new NativeTransfer('Media storage unavailable'); }
  const key = cacheKey(url,'media-info');
  let response;
  try {
    response = await fetch(url, {method:'HEAD', cache:'no-cache'});
  } catch (error) {
    const previous = await cache.match(key);
    if (previous) return previous.json();
    throw error;
  }
  const length = Number(response.headers.get('Content-Length'));
  if (response.status === 405 || response.status === 501) throw new NativeTransfer('HEAD unavailable');
  if (!response.ok) throw Error('Video metadata unavailable');
  if (!Number.isSafeInteger(length) || length <= 0) throw new NativeTransfer('Unknown video length');
  const version = response.headers.get('ETag') || response.headers.get('Last-Modified');
  if (!version || response.headers.get('Accept-Ranges')?.toLowerCase() !== 'bytes') throw new NativeTransfer('Use native video transfer');
  const info = {url, length, version};
  await cache.put(key, new Response(JSON.stringify(info)));
  return info;
}

function videoInfo(url) {
  if (!descriptions.has(url)) {
    descriptions.set(url, describe(url).catch(error => {
      descriptions.delete(url);
      throw error;
    }));
  }
  return descriptions.get(url);
}

function mediaPart(info, index) {
  const key = cacheKey(info.url,'media-part=' + index);
  const start = index * partSize;
  return {index, key, jobKey:key + ' ' + info.version, start, end:Math.min(start + partSize,info.length) - 1};
}

async function savedPart(cache, info, part) {
  const saved = await cache.match(part.key);
  return saved?.headers.get('X-Source-Version') === info.version ? saved : null;
}

async function fetchParts(info, parts, cache, warmOnly) {
  const {start} = parts[0];
  const {end} = parts[parts.length - 1];
  const headers = {Range:'bytes=' + start + '-' + end};
  if (!info.version.startsWith('W/')) headers['If-Range'] = info.version;
  const response = await fetch(info.url, {
    headers, cache:'no-store', priority:warmOnly ? 'low' : 'high'
  });
  const version = response.headers.get('ETag') || response.headers.get('Last-Modified');
  if (response.status !== 206 || response.headers.get('Content-Range') !== 'bytes ' + start + '-' + end + '/' + info.length ||
      (version && version !== info.version)) {
    await response.body?.cancel();
    descriptions.delete(info.url);
    if (response.status === 200) throw new NativeTransfer('Server returned the complete video');
    throw Error('Video changed or byte range unavailable');
  }

  // Share and cache each 4 MiB part as soon as it arrives, even inside a larger transfer.
  const reader = response.body.getReader();
  let chunk = new Uint8Array(), offset = 0;
  try {
    for (const part of parts) {
      const bytes = new Uint8Array(part.end - part.start + 1);
      for (let written = 0; written < bytes.length;) {
        if (offset === chunk.length) {
          const {value, done} = await reader.read();
          if (done) throw Error('Incomplete video range');
          chunk = value;
          offset = 0;
        }
        const count = Math.min(chunk.length - offset, bytes.length - written);
        bytes.set(chunk.subarray(offset,offset + count),written);
        written += count;
        offset += count;
      }
      if (part.end === end && (offset !== chunk.length || !(await reader.read()).done)) {
        throw Error('Unexpected data after video range');
      }
      if (!storageFull) {
        try { await cache.put(part.key, new Response(bytes, {headers:{'X-Source-Version':info.version}})); }
        catch { storageFull = true; }
      }
      part.resolve(bytes.buffer);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function startTransfer(info, parts, cache, warmOnly) {
  const pending = parts.map(part => {
    const state = {...part};
    state.promise = new Promise((resolve,reject) => {
      state.resolve = resolve;
      state.reject = reject;
    }).finally(() => inFlight.delete(state.jobKey));
    inFlight.set(state.jobKey,state.promise);
    return state;
  });
  fetchParts(info,pending,cache,warmOnly).catch(error => {
    for (const part of pending) part.reject(error);
  });
  return Promise.all(pending.map(part => part.promise));
}

async function getPart(info, index, warmOnly = false) {
  const cache = await caches.open(mediaCache);
  const part = mediaPart(info,index);
  const saved = await savedPart(cache,info,part);
  if (saved) return warmOnly ? null : saved.arrayBuffer();
  const active = inFlight.get(part.jobKey);
  if (active) {
    try { return await active; }
    catch (error) { if (error instanceof NativeTransfer) throw error; }
  }
  if (inFlight.has(part.jobKey)) return inFlight.get(part.jobKey);
  const [bytes] = await startTransfer(info,[part],cache,warmOnly);
  return bytes;
}

async function warmBatch(info, first, end) {
  const cache = await caches.open(mediaCache);
  const parts = Array.from({length:end-first},(_,offset) => mediaPart(info,first+offset));
  const saved = await Promise.all(parts.map(part => savedPart(cache,info,part)));
  if (parts.length > 1 && !saved.some(Boolean) && !parts.some(part => inFlight.has(part.jobKey))) {
    try { await startTransfer(info,parts,cache,true); return; }
    catch (error) { if (error instanceof NativeTransfer) throw error; }
  }
  // Reuse cached and in-flight parts, and retry a failed batch using ordinary ranges.
  for (const [offset, part] of parts.entries()) {
    if (!saved[offset]) await getPart(info,part.index,true);
  }
}

function requestedRange(header, length) {
  if (!header) return {start:0, end:length - 1};
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0,length - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), length - 1) : length - 1;
  return start <= end && start < length ? {start,end} : null;
}

async function videoResponse(request) {
  const info = await videoInfo(request.url);
  const header = request.headers.get('Range');
  const range = requestedRange(header,info.length);
  if (!range) return fetch(request);
  const headers = {'Content-Type':'video/mp4', 'Accept-Ranges':'bytes', 'Content-Length':String(range.end-range.start+1)};
  if (header) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + info.length;

  let cursor = range.start;
  let canceled = false;
  // Start the first read before sending headers so ordinary streaming can recover from a failed cache lookup.
  let first = await getPart(info,Math.floor(cursor / partSize));
  const stream = new ReadableStream({
    async pull(controller) {
      const index = Math.floor(cursor / partSize);
      const bytes = first || await getPart(info,index);
      first = null;
      if (canceled) return;
      const offset = cursor - index * partSize;
      const count = Math.min(bytes.byteLength - offset, range.end - cursor + 1);
      controller.enqueue(new Uint8Array(bytes,offset,count));
      cursor += count;
      if (cursor > range.end) controller.close();
    },
    cancel() { canceled = true; first = null; }
  });
  return new Response(stream,{headers,status:header ? 206 : 200});
}

async function warm(client, urls) {
  const plan = {};
  plans.set(client,plan);
  try {
    for (const url of urls) {
      if (plans.get(client) !== plan || storageFull) break;
      try {
        // A new loading screen can encounter a replaced movie under the same name.
        descriptions.delete(url);
        const info = await videoInfo(url);
        const partCount = Math.ceil(info.length / partSize);
        for (let index = 0; index < partCount; index += partsPerBatch) {
          if (plans.get(client) !== plan || storageFull) return;
          await warmBatch(info,index,Math.min(index + partsPerBatch,partCount));
        }
      } catch (error) {
        // Hosts without range support can still warm their ordinary HTTP cache.
        if (plans.get(client) !== plan || storageFull) return;
        if (!(error instanceof NativeTransfer)) continue;
        try {
          const response = await fetch(url,{priority:'low',cache:'force-cache'});
          if (response.ok) await response.body?.pipeTo(new WritableStream());
        } catch { /* Playback retries using the native URL. */ }
      }
    }
  } finally {
    if (plans.get(client) === plan) plans.delete(client);
  }
}

self.addEventListener('install',event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));
self.addEventListener('message',event => {
  if (event.data?.type !== 'warm-videos' || !Array.isArray(event.data.urls) || !event.source) return;
  event.waitUntil(warm(event.source.id,event.data.urls.filter(url => typeof url === 'string' && isClip(url))));
});
self.addEventListener('fetch',event => {
  if (event.request.method === 'GET' && isClip(event.request.url)) {
    event.respondWith(videoResponse(event.request).catch(() => fetch(event.request)));
  }
});
