'use strict';

window.stillwaterEmbed = (() => {
  const embedded = window.parent !== window;
  let active = !embedded;
  let ended = false;
  let engine;
  const audioContexts = new Set();

  function notify(type, detail = {}) {
    if (embedded) window.parent.postMessage({channel:'stillwater-embed', type, ...detail}, location.origin);
  }

  // Godot and Stillwater's voice mixer each create their own AudioContext.
  // Hold both until the host reveals the frame, including automatic resume attempts.
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Context = window[name];
    if (!embedded || !Context) continue;
    window[name] = new Proxy(Context, {
      construct(target, args, newTarget) {
        const context = Reflect.construct(target, args, newTarget);
        const resume = context.resume.bind(context);
        audioContexts.add(context);
        if (!active) context.suspend().catch(() => {});
        context.resume = () => active ? resume() : Promise.resolve();
        return context;
      }
    });
  }

  if (embedded) {
    for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'click', 'wheel', 'touchstart', 'touchmove']) {
      window.addEventListener(type, event => {
        if (active) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      }, {capture:true, passive:false});
    }
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent ||
          event.data?.channel !== 'stillwater-host' || ended) return;
      if (event.data.type === 'activate') {
        active = true;
        for (const context of audioContexts) context.resume().catch(() => {});
        document.getElementById('canvas').focus({preventScroll:true});
      }
    });
  }

  return {
    embedded,
    get active() { return active; },
    attach(game, runtime) {
      engine = runtime;
      for (const method of ['requestCapture', 'speak', 'npcSpeak', 'playIntro']) {
        const original = game[method];
        game[method] = (...args) => { if (active) return original(...args); };
      }
    },
    stop() {
      active = false;
      ended = true;
      document.exitPointerLock?.();
      for (const context of audioContexts) context.suspend().catch(() => {});
      window.speechSynthesis?.cancel();
      engine?.requestQuit();
    },
    progress(current, total) { notify('progress', {current, total}); },
    ready() { notify('ready'); },
    error(message) { notify('error', {message}); }
  };
})();
