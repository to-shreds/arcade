import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const pagePath = fileURLToPath(new URL("../../../chat-room/index.html", import.meta.url));
const token = "r".repeat(43);

function enterName(window, value) {
  const input = window.document.querySelector("#startName");
  input.value = value;
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function room(overrides = {}) {
  return {
    code: "ABC234", game: "chat", version: 1, revision: 1, chatVersion: 0, status: "active", ready: true,
    hostPlayerId: "p_host", minPlayers: 1, maxPlayers: 32,
    playerId: "p_host", seat: 0,
    members: [{ playerId: "p_host", seat: 0, username: "River", connected: true, joinedAt: "2026-09-01T00:00:00.000Z" }],
    presence: { p_host: true }, turn: null, state: null, result: null, chat: [],
    createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides
  };
}

function response(value, status = 200) {
  return { ok: status >= 200 && status < 300, status, async json() { return value; } };
}

async function loadChat(fetchImpl, saved = null, options = {}) {
  const errors = [], sockets = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error));
  const html = await readFile(pagePath, "utf8");
  const dom = new JSDOM(html, {
    url: options.url || "https://to-shreds.github.io/arcade/chat-room/index.html",
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (saved) window.localStorage.setItem("arcadeChat_session_v1", JSON.stringify(saved));
      for (const [key, value] of Object.entries(options.storage || {})) window.localStorage.setItem(key, String(value));
      if (options.bridge) window.ArcadeMultiplayer = options.bridge;
      window.fetch = fetchImpl;
      window.confirm = () => true;
      window.alert = () => {};
      window.WebSocket = class {
        static CONNECTING = 0; static OPEN = 1; static CLOSED = 3;
        constructor(url) { this.url = url; this.readyState = 0; sockets.push(this); queueMicrotask(() => { this.readyState = 1; this.onopen?.({}); }); }
        close() { this.readyState = 3; }
        emitState(next) { this.onmessage?.({ data: JSON.stringify({ type: "state", room: next }) }); }
      };
      options.install?.(window);
    }
  });
  if (dom.window.document.readyState !== "complete") await new Promise((resolve) => dom.window.addEventListener("load", resolve, { once: true }));
  await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
  return { dom, errors, sockets };
}

test("Nearby Chat uses the locked Arcade identity, keeps rename disabled, and prefills invitations without autojoining", async () => {
  const calls = [], invitations = [];
  let homeCalls = 0;
  const identity = { memberId: "member-logan", nickname: "Logan", avatar: "🦖" };
  const state = { nearby: true, connected: 3, identity };
  const bridge = {
    getStatus: () => state,
    preferredUsername: () => identity.nickname,
    onStatus(listener) { listener(state); return () => {}; },
    invite(...args) { invitations.push(args); return true; },
    goHome() { homeCalls++; return true; }
  };
  const lockedRoom = room({ members: [{ playerId: "p_host", seat: 0, username: "Logan", connected: true, joinedAt: "2026-09-01T00:00:00.000Z" }] });
  const fetchImpl = async (url, request = {}) => {
    calls.push({ url: String(url), options: request });
    return response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: lockedRoom });
  };
  const { dom, errors } = await loadChat(fetchImpl, null, {
    bridge,
    url: "https://to-shreds.github.io/arcade/chat-room/index.html?room=ABC234"
  });
  try {
    const { document, Event } = dom.window;
    assert.equal(calls.length, 0, "an invitation must not autojoin");
    assert.equal(document.querySelector("#joinCode").value, "ABC234");
    assert.equal(document.querySelector("#joinOverlay").classList.contains("hidden"), false);
    assert.equal(document.querySelector("#startName").value, "Logan");
    for (const id of ["startName", "joinName"]) {
      assert.equal(document.querySelector("#" + id).value, identity.nickname);
      assert.equal(document.querySelector("#" + id).readOnly, true, "Nearby names cannot be edited");
    }
    assert.equal(document.querySelector("#renameBtn").hidden, true);
    assert.match(document.querySelector("#multiplayerTransportStatus").textContent, /Nearby Arcade · 3 connected.*Logan/);

    document.querySelector("#joinBackBtn").click();
    assert.equal(document.querySelector("#roomChoices").hidden, false);
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(JSON.parse(calls[0].options.body).username, "Logan");
    assert.deepEqual(invitations, [["chat-room", "ABC234", "Arcade Chat"]]);

    document.querySelector("#renameInput").value = "Spoofed";
    document.querySelector("#renameForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 10));
    assert.equal(calls.length, 1, "Nearby rename must not reach the room service");

    document.querySelector("#homeBtn").click();
    assert.equal(homeCalls, 1);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("saved chat rooms require an explicit resume and never bypass the start screen", async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room() });
  };
  const { dom, errors, sockets } = await loadChat(fetchImpl, { code: "ABC234", token });
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector("#startOverlay").classList.contains("hidden"), false);
    assert.equal(document.querySelector("#roomView").classList.contains("hidden"), true);
    assert.equal(document.querySelector("#resumeBtn").hidden, false);
    assert.match(document.querySelector("#resumeBtn").textContent, /ABC234/);
    assert.equal(document.querySelector("#roomChoices").hidden, true);
    enterName(dom.window, "   ");
    document.querySelector("#resumeBtn").click();
    assert.equal(document.querySelector("#roomChoices").hidden, true);
    enterName(dom.window, "River");
    assert.equal(document.querySelector("#roomChoices").hidden, false);
    assert.equal(calls.length, 0);
    assert.equal(sockets.length, 0);

    document.querySelector("#resumeBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/api\/arcade\/rooms\/ABC234\/join$/);
    assert.deepEqual(JSON.parse(calls[0].options.body), { reconnectToken: token });
    assert.equal(document.querySelector("#startOverlay").classList.contains("hidden"), true);
    assert.equal(document.querySelector("#roomView").classList.contains("hidden"), false);
    assert.equal(sockets.length, 1);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("chat creation, safe message rendering, presence, and nickname changes work", async () => {
  const calls = [];
  let current = room();
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const path = new URL(String(url)).pathname;
    if (path === "/api/arcade/rooms") return response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: current });
    const action = JSON.parse(options.body || "{}");
    if (action.type === "chat") {
      current = room({ revision: 2, chatVersion: 1, chat: [{ id: "m_1", playerId: "p_host", seat: 0, username: "River", text: action.text, createdAt: "2026-09-01T00:01:00.000Z" }] });
      return response({ ok: true, room: current });
    }
    if (action.type === "rename") {
      current = room({ revision: 3, chatVersion: 1, members: [{ playerId: "p_host", seat: 0, username: action.username, connected: true, joinedAt: "2026-09-01T00:00:00.000Z" }] });
      return response({ ok: true, room: current });
    }
    throw new Error("Unexpected request " + path);
  };
  const { dom, errors, sockets } = await loadChat(fetchImpl);
  try {
    const { document, Event } = dom.window;
    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.deepEqual(JSON.parse(calls[0].options.body), { game: "chat", username: "River", maxPlayers: 32, chatProtocol: 2 });
    assert.equal(document.querySelector("#roomCode").textContent, "ABC234");
    assert.match(document.querySelector("#members").textContent, /River \(you\)/);
    assert.equal(document.querySelector(".presence").classList.contains("on"), true);
    assert.equal(sockets.length, 1);

    const message = '<img src=x onerror="globalThis.hacked=true"> hello';
    document.querySelector("#messageInput").value = message;
    document.querySelector("#composer").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(JSON.parse(calls[1].options.body).text, message);
    assert.equal(document.querySelector(".messageText").textContent, message);
    assert.equal(document.querySelector(".messageText img"), null);
    assert.equal(dom.window.hacked, undefined);

    document.querySelector("#renameBtn").click();
    document.querySelector("#renameInput").value = "Sky";
    document.querySelector("#renameForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.deepEqual(JSON.parse(calls[2].options.body), { type: "rename", expectedVersion: 1, username: "Sky" });
    assert.match(document.querySelector("#members").textContent, /Sky \(you\)/);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("join opens a full room-code field and preserves typed character order", async () => {
  const calls = [];
  const guestRoom = room({ playerId: "p_guest", seat: 1, members: [
    { playerId: "p_host", seat: 0, username: "River", connected: true, joinedAt: "2026-09-01T00:00:00.000Z" },
    { playerId: "p_guest", seat: 1, username: "Sky", connected: true, joinedAt: "2026-09-01T00:01:00.000Z" }
  ] });
  const fetchImpl = async (url, options = {}) => { calls.push({ url: String(url), options }); return response({ ok: true, code: "ABC234", token, playerId: "p_guest", seat: 1, room: guestRoom }); };
  const { dom, errors } = await loadChat(fetchImpl);
  try {
    const { document, Event } = dom.window;
    document.querySelector("#startName").value = "Sky";
    document.querySelector("#joinOpenBtn").click();
    const input = document.querySelector("#joinCode");
    for (const character of "abc234") {
      input.value += character;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    assert.equal(input.value, "ABC234");
    document.querySelector("#joinForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.match(calls[0].url, /\/api\/arcade\/rooms\/ABC234\/join$/);
    assert.deepEqual(JSON.parse(calls[0].options.body), { username: "Sky" });
    assert.match(document.querySelector("#members").textContent, /Sky \(you\)/);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("a replacement chat socket cancels the older reconnect timer", async () => {
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room() });
  const { dom, errors, sockets } = await loadChat(fetchImpl);
  try {
    const { document } = dom.window;
    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(sockets.length, 1);
    const first = sockets[0];
    first.readyState = 3;
    first.onclose?.({});
    dom.window.dispatchEvent(new dom.window.Event("online"));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 750));
    assert.equal(sockets.length, 2);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("out-of-order equal-version chat snapshots cannot erase newer messages", async () => {
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room() });
  const { dom, errors, sockets } = await loadChat(fetchImpl);
  try {
    const { document } = dom.window;
    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    const newest = room({ version: 1, revision: 3, chatVersion: 2, chat: [{ id: "m_2", playerId: "p_host", seat: 0, username: "River", text: "Newest", createdAt: "2026-09-01T00:02:00.000Z" }] });
    const stale = room({ version: 1, revision: 2, chatVersion: 1, chat: [] });
    sockets[0].emitState(newest);
    sockets[0].emitState(stale);
    assert.equal(document.querySelector(".messageText").textContent, "Newest");
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("incoming message sound ignores history, replay, own messages, and a persisted mute", async () => {
  let chimeStarts = 0;
  const history = { id: "m_history", playerId: "p_guest", seat: 1, username: "Sky", text: "Earlier", createdAt: "2026-09-01T00:01:00.000Z" };
  const initial = room({ chatVersion: 1, chat: [history] });
  const installAudio = (window) => {
    window.AudioContext = class {
      constructor() { this.state = "running"; this.currentTime = 0; this.destination = {}; }
      createOscillator() { return { frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() { chimeStarts++; }, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    };
  };
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: initial });
  const { dom, errors, sockets } = await loadChat(fetchImpl, null, { install: installAudio });
  try {
    const { document } = dom.window;
    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    const log = document.querySelector("#messages");
    assert.equal(log.getAttribute("role"), "log");
    assert.equal(log.getAttribute("aria-live"), "polite");
    assert.equal(log.getAttribute("aria-relevant"), "additions");
    assert.equal(chimeStarts, 0, "room history must be silent");

    const incoming = { id: "m_new", playerId: "p_guest", seat: 1, username: "Sky", text: "Hello", createdAt: "2026-09-01T00:02:00.000Z" };
    const newest = room({ revision: 2, chatVersion: 2, chat: [history, incoming] });
    const historyNode = document.querySelector('[data-message-key="m_history"]');
    sockets[0].emitState(newest);
    assert.equal(chimeStarts, 1);
    sockets[0].emitState(newest);
    assert.equal(chimeStarts, 1, "a replayed snapshot must not chime again");
    assert.equal(document.querySelector('[data-message-key="m_history"]'), historyNode, "replay must not rebuild and re-announce history");

    const own = { id: "m_own", playerId: "p_host", seat: 0, username: "River", text: "Mine", createdAt: "2026-09-01T00:03:00.000Z" };
    sockets[0].emitState(room({ revision: 3, chatVersion: 3, chat: [history, incoming, own] }));
    assert.equal(chimeStarts, 1, "own messages must be silent");

    document.querySelector("#soundBtn").click();
    assert.equal(document.querySelector("#soundBtn").getAttribute("aria-pressed"), "false");
    assert.equal(document.querySelector("#soundText").textContent, "Muted");
    assert.equal(dom.window.localStorage.getItem("arcadeChat_sound_v1"), "0");
    const mutedIncoming = { id: "m_muted", playerId: "p_guest", seat: 1, username: "Sky", text: "Still there?", createdAt: "2026-09-01T00:04:00.000Z" };
    sockets[0].emitState(room({ revision: 4, chatVersion: 4, chat: [history, incoming, own, mutedIncoming] }));
    assert.equal(chimeStarts, 1, "muted incoming messages must be silent");
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }

  const mutedLoad = await loadChat(fetchImpl, null, { install: installAudio, storage: { arcadeChat_sound_v1: "0" } });
  try {
    assert.equal(mutedLoad.dom.window.document.querySelector("#soundText").textContent, "Muted", "mute preference is restored on reload");
    assert.equal(mutedLoad.errors.length, 0, mutedLoad.errors.map((error) => error.message).join("\n"));
  } finally { mutedLoad.dom.window.close(); }
});

test("desktop notifications are gesture-opt-in, background-only, plain text, and deduplicated across reconnect", async () => {
  const notifications = [];
  let permissionRequests = 0;
  let notificationPermission = "default";
  const history = { id: "m_history", playerId: "p_guest", seat: 1, username: "Sky", text: "Earlier", createdAt: "2026-09-01T00:01:00.000Z" };
  const initial = room({ chatVersion: 1, chat: [history] });
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: initial });
  const installNotifications = (window) => {
    window.Notification = class {
      static get permission() { return notificationPermission; }
      static async requestPermission() { permissionRequests++; notificationPermission = "granted"; return "granted"; }
      constructor(title, options) { notifications.push({ title, options }); }
    };
  };
  const { dom, errors, sockets } = await loadChat(fetchImpl, null, { install: installNotifications });
  try {
    const { document, Event } = dom.window;
    let hidden = true;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => hidden ? "hidden" : "visible" });
    document.hasFocus = () => !hidden;
    assert.equal(permissionRequests, 0, "loading Chat must not request notification permission");
    document.querySelector("#notifyBtn").click();
    assert.equal(permissionRequests, 0, "opening notification settings must not request permission");
    [...document.querySelectorAll("#extraContent button")].find(button=>button.textContent==="Enable alerts while Chat is open").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 10));
    assert.equal(permissionRequests, 1, "permission is requested only by the explicit enable gesture");
    document.querySelector("#extraClose").click();
    assert.equal(document.querySelector("#notifyBtn").getAttribute("aria-pressed"), "true");
    assert.equal(dom.window.localStorage.getItem("arcadeChat_notifications_v1"), "1");

    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(notifications.length, 0, "history must not trigger a desktop notification");

    const incoming = { id: "m_notify", playerId: "p_guest", seat: 1, username: "<Sky>\u0000", text: "<b>Hello</b>\u0000 there", createdAt: "2026-09-01T00:02:00.000Z" };
    const newest = room({ revision: 2, chatVersion: 2, chat: [history, incoming] });
    sockets[0].emitState(newest);
    assert.equal(notifications.length, 1);
    assert.doesNotMatch(notifications[0].title, /[<>\u0000-\u001f\u007f]/);
    assert.doesNotMatch(notifications[0].options.body, /[<>\u0000-\u001f\u007f]/);
    assert.equal(notifications[0].options.silent, true);

    sockets[0].readyState = 3;
    sockets[0].onclose?.({});
    dom.window.dispatchEvent(new Event("online"));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.equal(sockets.length, 2);
    sockets[1].emitState(newest);
    assert.equal(notifications.length, 1, "reconnect replay must not notify twice");

    const own = { id: "m_own", playerId: "p_host", seat: 0, username: "River", text: "Mine", createdAt: "2026-09-01T00:03:00.000Z" };
    sockets[1].emitState(room({ revision: 3, chatVersion: 3, chat: [history, incoming, own] }));
    assert.equal(notifications.length, 1, "own messages must not notify");

    hidden = false;
    const visibleIncoming = { id: "m_visible", playerId: "p_guest", seat: 1, username: "Sky", text: "Visible", createdAt: "2026-09-01T00:04:00.000Z" };
    sockets[1].emitState(room({ revision: 4, chatVersion: 4, chat: [history, incoming, own, visibleIncoming] }));
    assert.equal(notifications.length, 1, "focused visible Chat must not send a desktop notification");
    assert.equal(permissionRequests, 1);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }

  const enabledLoad = await loadChat(fetchImpl, null, { install: installNotifications, storage: { arcadeChat_notifications_v1: "1" } });
  try {
    assert.equal(enabledLoad.dom.window.document.querySelector("#notifyText").textContent, "While open", "notification preference is restored when permission remains granted");
    assert.equal(enabledLoad.dom.window.document.querySelector("#notifyBtn").getAttribute("aria-pressed"), "true");
    assert.equal(permissionRequests, 1, "restoring the preference never requests permission during load");
    assert.equal(enabledLoad.errors.length, 0, enabledLoad.errors.map((error) => error.message).join("\n"));
  } finally { enabledLoad.dom.window.close(); }
});

test("failed new Chat attempts release their implicit authority pin", async () => {
  let resets = 0;
  const calls = [];
  const bridge = {
    getStatus: () => ({ nearby: true, effectiveTransport: "nearby", connected: 2 }),
    preferredUsername: (fallback) => fallback,
    resetRoomTransport() { resets++; }
  };
  const fetchImpl = async (url, options = {}) => { calls.push({ url: String(url), options }); return response({ ok: false, error: "Nearby unavailable" }, 503); };
  const { dom, errors } = await loadChat(fetchImpl, null, { bridge });
  try {
    const { document, Event } = dom.window;
    document.querySelector("#startName").value = "River";
    document.querySelector("#createBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.equal(resets, 1);
    assert.equal(dom.window.localStorage.getItem("arcadeChat_session_v1"), null);

    document.querySelector("#joinOpenBtn").click();
    document.querySelector("#joinCode").value = "ABC234";
    document.querySelector("#joinForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.equal(resets, 2);
    assert.equal(calls.length, 2);
    assert.equal(calls.every((call) => !call.options.headers?.authorization), true, "a failed new attempt must not send a saved token");
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("saved Chat resumes re-pin the saved authority after transient failure and forget the membership on 410", async () => {
  let resets = 0, active = null;
  const pins = [];
  const requests = [];
  const saved = { code: "ABC234", token, transport: "nearby" };
  const bridge = {
    getStatus: () => ({ nearby: false, effectiveTransport: "cloudflare", connected: 1 }),
    pinRoomTransport(value) { pins.push(value); active = value; return value; },
    resetRoomTransport() { resets++; active = null; }
  };
  const fetchImpl = async (url, options) => {
    requests.push({ transport: active, path: new URL(url).pathname, body: JSON.parse(options.body) });
    return requests.length === 1
      ? response({ ok: false, error: "Nearby temporarily unavailable" }, 503)
      : response({ ok: false, error: "Room is gone" }, 410);
  };
  const reconnect = { transport: "nearby", path: "/api/arcade/rooms/ABC234/join", body: { reconnectToken: token } };
  const { dom, errors } = await loadChat(fetchImpl, saved, { bridge });
  try {
    const { document } = dom.window;
    enterName(dom.window, "River");
    document.querySelector("#resumeBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.deepEqual(pins, ["nearby"]);
    assert.deepEqual(requests, [reconnect], "the Nearby token is only sent after pinning Nearby");
    assert.equal(resets, 1, "an unsuccessful connection releases the active pin for other room choices");
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("arcadeChat_session_v1")), saved);
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("arcadeChat_rooms_v2")), [saved]);
    assert.equal(document.querySelector("#resumeBtn").hidden, false);

    document.querySelector("#resumeBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.deepEqual(pins, ["nearby", "nearby"]);
    assert.deepEqual(requests, [reconnect, reconnect]);
    assert.equal(resets, 2);
    assert.equal(dom.window.localStorage.getItem("arcadeChat_session_v1"), null);
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("arcadeChat_rooms_v2")), []);
    assert.equal(document.querySelector("#resumeBtn").hidden, true);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("incoming image-only messages render safely, notify once, and support the accessible viewer", async () => {
  const notifications = [];
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room() });
  const { dom, errors, sockets } = await loadChat(fetchImpl, null, {
    storage: { arcadeChat_notifications_v1: "1" },
    install(window) { window.Notification = class { static permission = "granted"; constructor(title, options) { notifications.push({ title, options }); } }; }
  });
  try {
    const { document, KeyboardEvent } = dom.window;
    document.hasFocus = () => false;
    document.querySelector("#startName").value = "River"; document.querySelector("#createBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    const image = { dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAMCAIAAADtbgqsAAAAGUlEQVR4nGMUOXGHgVzARLbOUc2jmmmuGQALXwHQpdKmfgAAAABJRU5ErkJggg==", width: 20, height: 12 };
    const incoming = { id: "m_image", playerId: "p_guest", username: "Sky", text: "", image, createdAt: "2026-09-01T00:02:00.000Z" };
    const next = room({ revision: 2, chatVersion: 1, chat: [incoming] });
    sockets[0].emitState(next); sockets[0].emitState(next);
    assert.equal(document.querySelectorAll(".chatImage").length, 1);
    assert.equal(document.querySelector(".chatImage").getAttribute("src"), image.dataUrl);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].options.body, "You have a new chat message.");
    const button = document.querySelector(".chatImageButton"); button.click();
    assert.equal(document.querySelector("#imageViewer").classList.contains("hidden"), false);
    assert.equal(document.querySelector(".app").inert, true);
    dom.window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    assert.equal(document.querySelector("#imageViewer").classList.contains("hidden"), true);
    assert.equal(document.activeElement, button);
    const invalid = { ...incoming, id: "m_unsafe", image: { ...image, dataUrl: "javascript:alert(1)" } };
    sockets[0].emitState(room({ revision: 3, chatVersion: 2, chat: [incoming, invalid] }));
    assert.equal(document.querySelectorAll(".chatImage").length, 1);
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("chat pruning preserves message DOM and incoming messages do not pull readers away from history", async () => {
  const history = [0,1,2].map(index => ({ id: "history_" + index, playerId: "p_guest", username: "Sky", text: "Message " + index, createdAt: "2026-09-01T00:00:00.000Z" }));
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room({ chatVersion: 3, chat: history }) });
  const { dom, errors, sockets } = await loadChat(fetchImpl);
  try {
    const { document } = dom.window;
    document.querySelector("#startName").value = "River"; document.querySelector("#createBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 50));
    const retained = document.querySelector('[data-message-key="history_1"]'), list = document.querySelector("#messages");
    Object.defineProperty(list,"scrollHeight",{ get: () => 1000 }); Object.defineProperty(list,"clientHeight",{ get: () => 200 }); list.scrollTop = 100;
    const incoming = { id: "history_3", playerId: "p_guest", username: "Sky", text: "Newest", createdAt: "2026-09-01T00:02:00.000Z" };
    sockets[0].emitState(room({ revision: 2, chatVersion: 4, chat: [...history.slice(1), incoming] }));
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    assert.equal(document.querySelector('[data-message-key="history_1"]'), retained);
    assert.equal(document.querySelector('[data-message-key="history_0"]'), null);
    assert.equal(list.scrollTop, 100);
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("a delayed initial chat scroll cannot override a reader's newer scroll position", async () => {
  const frames = new Map(); let frameId = 0;
  const history = [{ id: "history_0", playerId: "p_guest", username: "Sky", text: "Earlier", createdAt: "2026-09-01T00:00:00.000Z" }];
  const fetchImpl = async () => response({ ok: true, code: "ABC234", token, playerId: "p_host", seat: 0, room: room({ chatVersion: 1, chat: history }) });
  const { dom, errors } = await loadChat(fetchImpl, null, { install(window) {
    window.requestAnimationFrame = callback => { const id = ++frameId; frames.set(id, callback); return id; };
    window.cancelAnimationFrame = id => frames.delete(id);
  } });
  try {
    const { document } = dom.window;
    document.querySelector("#startName").value = "River"; document.querySelector("#createBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    assert.ok(frames.size > 0, "the initial auto-scroll is deliberately queued");
    const list = document.querySelector("#messages");
    Object.defineProperty(list,"scrollHeight",{ get: () => 1000 }); Object.defineProperty(list,"clientHeight",{ get: () => 200 }); list.scrollTop = 100;
    for (const callback of [...frames.values()]) callback(1000);
    assert.equal(list.scrollTop, 100, "a reader moved before the delayed frame, so it must not scroll to the bottom");
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("emoji picker inserts multiple searchable emojis without OS keyboard",async()=>{
  const expanded=room({chatFeatures:2,maxPlayers:null,roomName:"Family"});
  const {dom,errors}=await loadChat(async()=>response({ok:true,code:"ABC234",token,room:expanded}));
  try{const d=dom.window.document;d.querySelector("#startName").value="River";d.querySelector("#createBtn").click();await new Promise(r=>dom.window.setTimeout(r,30));d.querySelector("#emojiBtn").click();const search=d.querySelector("#emojiSearch");search.value="dinosaur";search.dispatchEvent(new dom.window.Event("input",{bubbles:true}));assert.equal(d.querySelector("#emojiGrid button").textContent,"🦖");d.querySelector("#emojiGrid button").click();d.querySelector("#emojiGrid button").click();assert.equal(d.querySelector("#messageInput").value,"🦖🦖");d.querySelector("#favoriteEmojiBtn").click();assert.deepEqual(JSON.parse(dom.window.localStorage.getItem("arcadeChat_favoriteEmoji")),["🦖"]);d.querySelector("#extraClose").click();assert.equal(d.querySelector("#extraOverlay").classList.contains("hidden"),true);assert.equal(errors.length,0,errors.map(e=>e.message).join("\n"))}finally{dom.window.close()}
});
test("typing indicators never become messages",async()=>{
  const expanded=room({chatFeatures:2,maxPlayers:null,members:[...room().members,{playerId:"p_guest",username:"Sky",seat:1,connected:true}]});
  const {dom,errors,sockets}=await loadChat(async()=>response({ok:true,code:"ABC234",token,room:expanded}));
  try{const d=dom.window.document;d.querySelector("#startName").value="River";d.querySelector("#createBtn").click();await new Promise(r=>dom.window.setTimeout(r,30));sockets[0].onmessage({data:JSON.stringify({type:"chat-typing",playerId:"p_guest",active:true})});assert.match(d.querySelector("#typingBanner").textContent,/Sky is typing/);sockets[0].onmessage({data:JSON.stringify({type:"chat-typing",playerId:"p_guest",active:false})});assert.equal(d.querySelector("#typingBanner").textContent,"");assert.equal(d.querySelectorAll(".message").length,0);assert.equal(errors.length,0,errors.map(e=>e.message).join("\n"))}finally{dom.window.close()}
});

test("notification resume requires a fresh name and explicit selection of a locally saved Internet membership", async () => {
  const saved = { code: "ABC234", token, transport: "cloudflare" };
  const calls = [];
  const url = "https://to-shreds.github.io/arcade/chat-room/index.html?resumeChat=ABC234";
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return response({ ok: true, code: "ABC234", token, room: room({ chatFeatures: 2, maxPlayers: null }) });
  };
  const { dom, errors } = await loadChat(fetchImpl, saved, { url, storage: { arcadeChat_name_v1: "Old name" } });
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector("#startName").value, "");
    assert.equal(document.querySelector("#roomChoices").hidden, true);
    assert.equal(document.querySelector("#roomView").classList.contains("hidden"), true);
    enterName(dom.window, "River");
    assert.equal(calls.length, 0, "a notification must not automatically use saved credentials");
    assert.equal(document.querySelector("#roomChoices").hidden, false);
    assert.match(document.querySelector("#resumeBtn").textContent, /ABC234/);
    document.querySelector("#resumeBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    assert.equal(calls.length, 1);
    assert.equal(new URL(calls[0].url).pathname, "/api/arcade/rooms/ABC234/join");
    assert.deepEqual(JSON.parse(calls[0].options.body), { reconnectToken: token });
    assert.equal(document.querySelector("#roomView").classList.contains("hidden"), false);
    assert.equal(errors.length, 0);
  } finally { dom.window.close(); }

  for (const other of [null, { ...saved, transport: "nearby" }, { ...saved, code: "DEF567" }]) {
    const rejected = await loadChat(fetchImpl, other, { url });
    try {
      const { document } = rejected.dom.window;
      enterName(rejected.dom.window, "River");
      assert.match(document.querySelector("#startStatus").textContent, /No saved membership/);
      assert.equal(calls.length, 1, "an unrelated notification must not send a token");
      assert.equal(rejected.sockets.length, 0);
      assert.equal(rejected.errors.length, 0);
    } finally { rejected.dom.window.close(); }
  }
});
