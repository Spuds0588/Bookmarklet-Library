/**
 * A view-only screen share with a short code, for helping someone through a
 * form without installing anything. The person who needs help shares a screen;
 * the helper sees it and points, and nothing on either machine can be clicked
 * by the other side.
 *
 * The helpers at the top are pure and exported for the test suite. Everything
 * in init() runs only when the page is loaded.
 */

export const PREFIX = "blsupport-";
// No O/0 or I/1: a code gets read out loud down a phone line.
export const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export const roomCode = (bytes) =>
  Array.from(bytes)
    .slice(0, CODE_LENGTH)
    .map((byte) => ALPHABET[byte % ALPHABET.length])
    .join("");

export const normalizeCode = (value) =>
  String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CODE_LENGTH);

export const validCode = (value) => {
  const code = normalizeCode(value);
  return code.length === CODE_LENGTH && [...code].every((char) => ALPHABET.includes(char));
};

export const peerIdFor = (code) => `${PREFIX}${normalizeCode(code)}`;

export const supportLink = (base, code) => {
  const url = new URL(base);
  url.search = "";
  url.searchParams.set("room", normalizeCode(code));
  return url.href;
};

// A pointer is sent as a fraction of the shared picture, so a helper on a
// phone-sized window still points at the right corner of the host's monitor.
export const pointFrom = (event, rect) => {
  if (!rect || !rect.width || !rect.height) return null;
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  };
};

// Anything that arrives over the data channel is untrusted: only the three
// known shapes survive, and the numbers have to be fractions.
export const readMessage = (data) => {
  if (!data || typeof data !== "object") return null;
  if (data.type === "point") {
    const x = Number(data.x);
    const y = Number(data.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { type: "point", x, y };
  }
  if (data.type === "say") {
    const text = String(data.text ?? "").slice(0, 500).trim();
    return text ? { type: "say", text } : null;
  }
  if (data.type === "hello") return { type: "hello" };
  // The host closes a second helper. Saying why first means they read a
  // sentence instead of watching "Looking for that session…" for ever.
  if (data.type === "full") return { type: "full" };
  return null;
};

export const describe = (state) => {
  const table = {
    idle: "Not sharing",
    waiting: "Waiting for the helper",
    connected: "Helper connected",
    ended: "The session ended",
    error: "Something went wrong",
  };
  return table[state] ?? table.idle;
};

export const init = (win = globalThis) => {
  const doc = win.document;
  const $ = (id) => doc.getElementById(id);
  const lobby = $("lobby");
  const lobbyNote = $("lobby-note");
  const stage = $("stage");
  const video = $("video");
  const ghost = $("ghost");
  const screen = $("screen");
  const status = $("status");
  const dot = $("dot");
  const codeNode = $("room-code");
  const log = $("log");
  const chatForm = $("chat-form");
  const chatInput = $("chat-input");
  const copy = $("copy");
  const stop = $("stop");
  const start = $("start");
  const joinForm = $("join-form");
  const joinInput = $("join-code");

  if (!win.Peer) {
    status.textContent = "The connection library did not load. Check the network, then reload this page.";
    dot.dataset.state = "error";
    start.disabled = true;
    joinForm.querySelector("button").disabled = true;
    return;
  }

  let peer = null;
  let call = null;
  let conn = null;
  let stream = null;
  let code = "";
  let host = false;
  let lastPoint = 0;
  let refused = false;
  // A join that never opens and never errors would otherwise sit on
  // "Looking for that session…" with no way out.
  let handshakeTimer = 0;

  const setState = (state, text) => {
    dot.dataset.state = state === "connected" ? "online" : state === "error" ? "error" : "waiting";
    status.textContent = text ?? describe(state);
  };

  const append = (line, mine) => {
    const row = doc.createElement("p");
    row.className = mine ? "line mine" : "line";
    row.textContent = line;
    log.append(row);
    log.scrollTop = log.scrollHeight;
  };

  const send = (message) => {
    if (conn?.open) {
      try {
        conn.send(message);
      } catch {
        /* a closed channel is handled by its close event */
      }
    }
  };

  const onData = (data) => {
    const message = readMessage(data);
    if (!message) return;
    if (message.type === "point" && host) {
      const now = Date.now();
      if (now - lastPoint < 30) return;
      lastPoint = now;
      ghost.hidden = false;
      ghost.style.left = `${message.x * 100}%`;
      ghost.style.top = `${message.y * 100}%`;
      win.clearTimeout(ghost._timer);
      ghost._timer = win.setTimeout(() => (ghost.hidden = true), 2600);
      return;
    }
    if (message.type === "full") {
      refused = true;
      setState("error", "That session already has a helper. Ask them to stop sharing and start again.");
      return;
    }
    if (message.type === "say") append(message.text, false);
  };

  const attach = (connection) => {
    conn = connection;
    connection.on("data", onData);
    connection.on("open", () => {
      win.clearTimeout(handshakeTimer);
      refused = false;
      setState("connected");
      append(host ? "A helper joined. They can see this screen." : "Connected. Waiting for the screen.", false);
      if (host && stream) call = peer.call(connection.peer, stream);
    });
    connection.on("close", () => {
      conn = null;
      if (host) setState("waiting");
      else if (!refused) setState("ended", "The person sharing stopped, or the connection dropped.");
    });
    connection.on("error", () => setState("error", "The connection broke. Start again."));
  };

  const startSession = async () => {
    start.disabled = true;
    lobbyNote.textContent = "Waiting for the browser's share picker…";
    try {
      // The page a person needs help with is usually the one in front of them,
      // so the picker opens on its tab. Windows and screens stay on offer; a
      // tab keeps the helper's view of the form free of everything else.
      stream = await win.navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser", frameRate: { ideal: 15 } },
        preferCurrentTab: true,
        audio: false,
      });
    } catch {
      // The stage is not up yet, so a status line inside it would be invisible.
      start.disabled = false;
      lobbyNote.textContent = "The share was cancelled. Nothing is being sent.";
      return;
    }
    lobbyNote.textContent = "";
    host = true;
    code = roomCode(win.crypto.getRandomValues(new Uint8Array(CODE_LENGTH)));
    video.srcObject = stream;
    video.muted = true;
    lobby.hidden = true;
    stage.hidden = false;
    codeNode.textContent = code;
    setState("waiting");
    stream.getVideoTracks()[0]?.addEventListener("ended", () => stopSession("You stopped sharing."));

    peer = new win.Peer(peerIdFor(code), { debug: 0 });
    peer.on("connection", (connection) => {
      // One helper. A second person is told why rather than left on a
      // connection that will never open.
      if (conn) {
        const refuse = () => {
          try {
            connection.send({ type: "full" });
          } catch {}
          win.setTimeout(() => {
            try {
              connection.close();
            } catch {}
          }, 600);
        };
        if (connection.open) refuse();
        else connection.on("open", refuse);
        return;
      }
      attach(connection);
    });
    peer.on("error", (error) => {
      if (error?.type === "unavailable-id") {
        setState("error", "That code is already in use. Reload and start again.");
        return;
      }
      setState("error", "The signalling server refused the session. Try again.");
    });
  };

  const joinSession = (value) => {
    const wanted = normalizeCode(value);
    if (!validCode(wanted)) {
      lobbyNote.textContent = "A code is six letters and digits, without O, 0, I or 1.";
      return;
    }
    lobbyNote.textContent = "";
    host = false;
    code = wanted;
    lobby.hidden = true;
    stage.hidden = false;
    screen.hidden = true;
    codeNode.textContent = code;
    setState("waiting", "Looking for that session…");
    peer = new win.Peer({ debug: 0 });
    win.clearTimeout(handshakeTimer);
    handshakeTimer = win.setTimeout(() => {
      if (!conn?.open) setState("error", "No answer from that session. Check the code, or ask them to read it again.");
    }, 15000);
    peer.on("open", () => {
      const connection = peer.connect(peerIdFor(code), { reliable: true });
      attach(connection);
    });
    peer.on("call", (incoming) => {
      call = incoming;
      incoming.answer();
      incoming.on("stream", (remote) => {
        video.srcObject = remote;
        video.muted = false;
        screen.hidden = false;
        setState("connected");
      });
    });
    peer.on("error", (error) => {
      win.clearTimeout(handshakeTimer);
      if (error?.type === "peer-unavailable") setState("error", "No session with that code is open. Check it and try again.");
      else setState("error", "The connection failed. A strict network may need a relay that is not available here.");
    });
  };

  const stopSession = (why) => {
    win.clearTimeout(handshakeTimer);
    try {
      conn?.close();
    } catch {}
    try {
      call?.close();
    } catch {}
    try {
      peer?.destroy();
    } catch {}
    stream?.getTracks().forEach((track) => track.stop());
    conn = null;
    call = null;
    peer = null;
    stream = null;
    video.srcObject = null;
    ghost.hidden = true;
    log.replaceChildren();
    stage.hidden = true;
    lobby.hidden = false;
    start.disabled = false;
    screen.hidden = false;
    setState("idle", why ?? "Nothing is being shared.");
  };

  start.addEventListener("click", () => startSession());
  joinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    joinSession(joinInput.value);
  });
  joinInput.addEventListener("input", () => {
    joinInput.value = normalizeCode(joinInput.value);
    lobbyNote.textContent = "";
  });
  stop.addEventListener("click", () => stopSession());
  copy.addEventListener("click", async () => {
    try {
      await win.navigator.clipboard.writeText(supportLink(win.location.href, code));
      copy.textContent = "Link copied";
      win.setTimeout(() => (copy.textContent = "Copy link"), 1400);
    } catch {
      copy.textContent = "Copy failed";
    }
  });

  // The helper's pointer travels only while the pointer is over the picture.
  screen.addEventListener("mousemove", (event) => {
    if (host || !conn?.open) return;
    const point = pointFrom(event, screen.getBoundingClientRect());
    if (point) send({ type: "point", ...point });
  });
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = chatInput.value.trim().slice(0, 500);
    if (!text) return;
    send({ type: "say", text });
    append(text, true);
    chatInput.value = "";
  });

  // A link with ?room= prefills the join box, so the helper only presses Join.
  const wanted = new win.URLSearchParams(win.location.search).get("room");
  if (wanted && validCode(wanted)) {
    joinInput.value = normalizeCode(wanted);
    joinInput.focus();
  }
  setState("idle", "Nothing is being shared.");
};

if (typeof document !== "undefined" && document.getElementById("start")) init(globalThis);
