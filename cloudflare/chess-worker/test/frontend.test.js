import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const chessPath = fileURLToPath(new URL("../../../chess/index.html", import.meta.url));
const savePath = fileURLToPath(new URL("../../../arcade-save.js", import.meta.url));

function startBoard() {
  const board = Array(64).fill(null);
  for (const [index, piece] of [[0,"R"],[1,"N"],[2,"B"],[3,"Q"],[4,"K"],[5,"B"],[6,"N"],[7,"R"],[56,"r"],[57,"n"],[58,"b"],[59,"q"],[60,"k"],[61,"b"],[62,"n"],[63,"r"]]) board[index] = piece;
  for (let i = 8; i < 16; i++) board[i] = "P";
  for (let i = 48; i < 56; i++) board[i] = "p";
  return board;
}

function room(side = "w", code = "ABC234") {
  return {
    code, version: 2, side, ready: true, presence: { w: true, b: true }, pending: null,
    game: { board: startBoard(), turn: "w", castling: "KQkq", enPassant: null, halfmove: 0, fullmove: 1, moves: [], result: { over: false, reason: null, winner: null, check: false } }
  };
}

function tapSquare(window, square) {
  const target = window.document.querySelector(`#board .sq[data-sq="${square}"]`);
  assert.ok(target, `square ${square} exists`);
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, { pointerId: { value: 1 }, clientX: { value: 10 }, clientY: { value: 10 } });
    target.dispatchEvent(event);
  }
}

async function loadChess(fetchImpl = async () => { throw new Error("unexpected fetch"); }, savedSettings = null, savedOnlineSession = null, pageUrl = "https://to-shreds.github.io/arcade/chess/index.html", arcadeMultiplayer = null, storageDenied = false) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error));
  const [pageHtml, saveScript] = await Promise.all([readFile(chessPath,"utf8"),readFile(savePath,"utf8")]);
  const html = pageHtml.replace('<script src="../arcade-save.js"></script>', `<script>${saveScript}</script>`);
  const dom = new JSDOM(html, {
    url: pageUrl,
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (savedSettings) window.localStorage.setItem("arcadeChess_settings", savedSettings);
      if (savedOnlineSession) window.localStorage.setItem("arcadeChess_onlineSession_v1", savedOnlineSession);
      if (storageDenied) for (const method of ["getItem", "setItem", "removeItem"]) window.Storage.prototype[method] = function () { throw new window.DOMException("Storage is unavailable", "SecurityError"); };
      window.fetch = fetchImpl;
      if (arcadeMultiplayer) window.ArcadeMultiplayer = arcadeMultiplayer;
      window.confirm = () => true;
      window.alert = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.HTMLElement.prototype.setPointerCapture = () => {};
      window.HTMLElement.prototype.releasePointerCapture = () => {};
      window.__chessTestSockets = [];
      window.WebSocket = class {
        static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
        constructor(url) { this.url = url; this.readyState = 0; this.listeners = new Map(); window.__chessTestSockets.push(this); queueMicrotask(() => { this.readyState = 1; this.emit("open", {}); }); }
        addEventListener(type, fn) { const list = this.listeners.get(type) || []; list.push(fn); this.listeners.set(type, list); }
        emit(type, event) { for (const fn of this.listeners.get(type) || []) fn(event); }
        close() { this.readyState = 3; queueMicrotask(() => this.emit("close", {})); }
      };
    }
  });
  if (dom.window.document.readyState !== "complete") await new Promise((resolve) => dom.window.addEventListener("load", resolve, { once: true }));
  await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
  return { dom, errors };
}

test("denied browser storage preserves Chess startup, legal play, settings and menu dragging", async () => {
  const { dom, errors } = await loadChess(undefined, null, null, undefined, null, true);
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector("#setupModal").classList.contains("show"), true);
    assert.equal(document.querySelectorAll("#board .sq").length, 64);
    document.querySelector("#modePvp").click();
    tapSquare(dom.window, 12); tapSquare(dom.window, 28);
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().moves.length, 1);
    document.querySelector("#settingsBtn").click();
    const coordinates = document.querySelector("#coordCheck");
    coordinates.checked = !coordinates.checked;
    coordinates.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    document.querySelector("#prefsBack").click();
    const menu = document.querySelector("#menuBtn");
    for (const [type, x, y] of [["pointerdown", 10, 10], ["pointermove", 80, 70], ["pointerup", 80, 70]]) {
      const event = new dom.window.Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, { pointerId: { value: 8 }, clientX: { value: x }, clientY: { value: y } });
      menu.dispatchEvent(event);
    }
    assert.equal(menu.style.left, "70px");
    assert.equal(menu.style.top, "60px");
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().moves.length, 1);
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("Moves keeps the actual board visible while browsing and restores normal play on close", async () => {
  const { dom, errors } = await loadChess();
  try {
    const { document } = dom.window;
    document.querySelector("#modePvp").click();
    document.querySelector("#movesBtn").click();
    for (const shiftKey of [false, true]) {
      const tab = new dom.window.KeyboardEvent("keydown", {key:"Tab",shiftKey,bubbles:true,cancelable:true});
      document.dispatchEvent(tab);
      assert.equal(tab.defaultPrevented, true, "zero-move history wraps directly to Done without hidden game-over controls");
      assert.equal(document.activeElement.id, "movesClose");
    }
    document.querySelector("#movesClose").click();
    for (const [from, to] of [[12,28], [52,36], [6,21]]) { tapSquare(dom.window, from); tapSquare(dom.window, to); }
    const saved = dom.window.ArcadeSave.getAdapter().capture();
    document.querySelector("#movesBtn").click();
    assert.equal(document.querySelector("#historyBoardHost #board").inert, true);
    document.querySelector("#firstBtn").click();
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().currentPly, 0);
    assert.equal(document.querySelector('#board [data-sq="12"] .piece').textContent, "♙");
    assert.equal(document.querySelector('#board [data-sq="28"] .piece'), null);
    document.querySelector('#movesList [data-ply="1"]').click();
    assert.equal(document.querySelector('#board [data-sq="28"] .piece').textContent, "♙");
    tapSquare(dom.window, 52); tapSquare(dom.window, 36);
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().currentPly, 1, "history board cannot play or branch the saved game");
    document.querySelector("#lastBtn").click();
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().currentPly, 3);
    document.querySelector("#movesClose").click();
    assert.equal(document.querySelector(".board-wrap #board").inert, false);
    assert.equal(document.querySelector("#movesModal").getAttribute("aria-hidden"), "true");
    assert.deepEqual(dom.window.ArcadeSave.getAdapter().capture().moves, saved.moves);
    assert.deepEqual(dom.window.ArcadeSave.getAdapter().capture().states, saved.states);
    document.querySelector("#movesBtn").click(); document.querySelector("#firstBtn").click(); document.querySelector("#nextBtn").click(); document.querySelector("#movesClose").click();
    tapSquare(dom.window, 52); tapSquare(dom.window, 20);
    const rejected = dom.window.ArcadeSave.getAdapter().capture();
    assert.equal(rejected.currentPly, 1);
    assert.deepEqual(rejected.moves, saved.moves, "an illegal move from history cannot erase future moves");
    assert.deepEqual(rejected.states, saved.states, "an illegal move from history cannot erase saved positions");
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("CPU work pauses during Moves browsing and resumes from the latest position on close", async () => {
  const { dom, errors } = await loadChess();
  try {
    const { document } = dom.window;
    document.querySelector("#modePvp").click(); tapSquare(dom.window, 12); tapSquare(dom.window, 28);
    const saved = dom.window.ArcadeSave.getAdapter().capture();
    saved.settings.mode = "cpu"; saved.settings.playerSide = "w"; saved.settings.diff = 1;
    dom.window.ArcadeSave.getAdapter().restore(saved);
    document.querySelector("#movesBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 220));
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().moves.length, 1);
    document.querySelector("#firstBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 160));
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().currentPly, 0);
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().moves.length, 1);
    document.querySelector("#lastBtn").click(); document.querySelector("#movesClose").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 650));
    assert.equal(dom.window.ArcadeSave.getAdapter().capture().moves.length, 2, "CPU resumes exactly once after returning to live play");
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("online Moves remains live-only and follows accepted room updates without submitting an action", async () => {
  const calls = [], current = room("w");
  current.version = 3; current.game.board[12] = null; current.game.board[28] = "P";
  current.game.turn = "b"; current.game.moves = [{from:"e2",to:"e4",san:"e4"}];
  const { dom, errors } = await loadChess(async (url, options) => {
    calls.push({url:String(url),options});
    return {ok:true,status:200,async json(){return {ok:true,token:"t".repeat(43),side:"w",room:current};}};
  });
  try {
    const { document } = dom.window;
    document.querySelector("#onlineCreateBtn").click(); await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    document.querySelector("#movesBtn").click();
    assert.equal(document.querySelector("#historyBoardHost #board").inert, true);
    for (const id of ["firstBtn", "prevBtn", "nextBtn", "lastBtn", "plySlider"]) assert.equal(document.getElementById(id).disabled, true);
    assert.equal(document.querySelector('#movesList [data-ply="1"]').disabled, true);
    const before = calls.length;
    document.querySelector("#firstBtn").click(); document.querySelector('#movesList [data-ply="1"]').click();
    assert.equal(calls.length, before);
    assert.equal(document.querySelector('#board [data-sq="28"] .piece').textContent, "♙");
    const update = structuredClone(current);
    update.version = 4; update.game.board[52] = null; update.game.board[36] = "p"; update.game.turn = "w";
    update.game.moves.push({from:"e7",to:"e5",san:"e5"});
    dom.window.__chessTestSockets[0].emit("message", {data:JSON.stringify({type:"state",room:update})});
    assert.equal(document.querySelector('#historyBoardHost #board [data-sq="36"] .piece').textContent, "♟");
    assert.equal(document.querySelector("#historyPosition").textContent, "Live online position");
    assert.equal(document.querySelectorAll("#movesList .mv").length, 2);
    assert.equal(calls.length, before, "browsing accepted room state never creates a gameplay action");
    assert.equal(errors.length, 0, errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("a shell invitation prefills Chess join UI but never starts a room automatically", async () => {
  const calls = [];
  const { dom, errors } = await loadChess(async (...args) => { calls.push(args); throw new Error("unexpected fetch"); }, null, null,
    "https://to-shreds.github.io/arcade/chess/index.html?room=ABC234");
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector("#setupModal").classList.contains("show"), true);
    assert.equal(document.querySelector("#joinPane").hidden, false);
    assert.equal(document.querySelector("#onlineJoinCode").value, "ABC234");
    assert.equal(calls.length, 0);
    assert.match(document.querySelector("#modeText").textContent, /LOCAL PVP/);
    assert.ok(document.querySelector("#modePvp"));
    assert.ok(document.querySelector("#modeCpu"));
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("simplified setup preserves local play, all CPU levels and secondary settings", async () => {
  const { dom, errors } = await loadChess();
  const { document, Event } = dom.window;
  assert.equal(document.querySelectorAll("#startPane .startCard").length, 3);
  assert.equal(document.querySelector("#diffRange").min, "1");
  assert.equal(document.querySelector("#diffRange").max, "10");

  document.querySelector("#prefsOpen").click();
  assert.equal(document.querySelector("#prefsPane").hidden, false);
  const orientation = document.querySelector("#opponentFacingCheck");
  orientation.checked = false;
  orientation.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(JSON.parse(dom.window.localStorage.getItem("arcadeChess_settings")).opponentFacingByMode.pvp, false);
  document.querySelector("#prefsBack").click();
  document.querySelector("#modePvp").click();
  assert.equal(document.querySelectorAll("#board .sq").length, 64);
  assert.match(document.querySelector("#modeText").textContent, /LOCAL PVP/);
  tapSquare(dom.window, 12);
  tapSquare(dom.window, 28);
  assert.equal(document.querySelector("#turnText").textContent, "BLACK");

  for (let level = 1; level <= 10; level++) {
    document.querySelector("#newBtn").click();
    const range = document.querySelector("#diffRange");
    range.value = String(level);
    range.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("#sideWhite").click();
    document.querySelector("#modeCpu").click();
    assert.match(document.querySelector("#modeText").textContent, new RegExp("L" + level + "\\)"));
  }
  assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  dom.window.close();
});

test("opponent pieces face the other player by default only in local PVP", async () => {
  const fetchImpl = async (url) => {
    if (!String(url).endsWith("/api/chess/rooms")) throw new Error("unexpected fetch " + url);
    return { ok: true, status: 200, async json() { return { ok: true, token: "t".repeat(43), side: "w", room: room("w") }; } };
  };
  const { dom, errors } = await loadChess(fetchImpl);
  try {
    const { document } = dom.window;
    assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 16);

    document.querySelector("#modeCpu").click();
    assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 0);
    document.querySelector("#settingsBtn").click();
    assert.equal(document.querySelector("#opponentFacingCheck").checked, false);

    document.querySelector("#prefsBack").click();
    document.querySelector("#onlineCreateBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.match(document.querySelector("#modeText").textContent, /ONLINE ABC234/);
    assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 0);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally {
    dom.window.close();
  }
});

test("opponent-piece orientation overrides persist separately for each mode", async () => {
  const first = await loadChess();
  const { document, Event } = first.dom.window;
  document.querySelector("#modeCpu").click();
  document.querySelector("#settingsBtn").click();
  const orientation = document.querySelector("#opponentFacingCheck");
  assert.equal(orientation.checked, false);
  orientation.checked = true;
  orientation.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 16);

  const stored = JSON.parse(first.dom.window.localStorage.getItem("arcadeChess_settings"));
  assert.equal(stored.opponentFacingByMode.cpu, true);
  assert.equal(stored.opponentFacingByMode.pvp, null);
  assert.equal(stored.opponentFacingByMode.online, null);
  first.dom.window.close();

  const restored = await loadChess(undefined, JSON.stringify(stored));
  try {
    const restoredDocument = restored.dom.window.document;
    assert.match(restoredDocument.querySelector("#modeText").textContent, /CPU/);
    assert.equal(restoredDocument.querySelectorAll("#board .piece.opposite-facing").length, 16);
    restoredDocument.querySelector("#settingsBtn").click();
    assert.equal(restoredDocument.querySelector("#opponentFacingCheck").checked, true);
    restoredDocument.querySelector("#prefsBack").click();
    restoredDocument.querySelector("#modePvp").click();
    assert.equal(restoredDocument.querySelectorAll("#board .piece.opposite-facing").length, 16);
    assert.equal(restored.errors.length, 0, restored.errors.map((error) => error.message).join("\n"));
  } finally {
    restored.dom.window.close();
  }
});

test("legacy saved defaults do not keep CPU pieces rotated", async () => {
  const legacySettings = JSON.stringify({ mode: "cpu", playerSide: "w", opponentFacing: true });
  const { dom, errors } = await loadChess(undefined, legacySettings);
  try {
    const { document } = dom.window;
    assert.match(document.querySelector("#modeText").textContent, /CPU/);
    assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 0);
    document.querySelector("#settingsBtn").click();
    assert.equal(document.querySelector("#opponentFacingCheck").checked, false);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally {
    dom.window.close();
  }
});

test("flipped coordinates and opponent-piece orientation persist correctly", async () => {
  const first = await loadChess();
  const { document, Event } = first.dom.window;
  document.querySelector("#sideBlack").click();
  const topLeft = document.querySelector("#board .sq:first-child");
  const bottomLeft = document.querySelectorAll("#board .sq")[56];
  assert.equal(topLeft.dataset.sq, "7");
  assert.equal(topLeft.querySelector(".coord.rank").textContent, "1");
  assert.equal(bottomLeft.dataset.sq, "63");
  assert.equal(bottomLeft.querySelector(".coord.file").textContent, "h");
  assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 16);

  const orientation = document.querySelector("#opponentFacingCheck");
  orientation.checked = false;
  orientation.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(document.querySelectorAll("#board .piece.opposite-facing").length, 0);
  const saved = first.dom.window.localStorage.getItem("arcadeChess_settings");
  first.dom.window.close();

  const restored = await loadChess(undefined, saved);
  assert.equal(restored.dom.window.document.querySelector("#opponentFacingCheck").checked, false);
  assert.equal(restored.dom.window.document.querySelectorAll("#board .piece.opposite-facing").length, 0);
  assert.equal(restored.errors.length, 0, restored.errors.map((error) => error.message).join("\n"));
  restored.dom.window.close();
});

test("a saved online room never bypasses the startup mode menu", async () => {
  const calls = [];
  const saved = { code: "ABC234", token: "r".repeat(43) };
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/api/chess/rooms/ABC234/join")) {
      return { ok: true, status: 200, async json() { return { ok: true, token: saved.token, side: "w", room: room("w") }; } };
    }
    throw new Error("unexpected fetch " + url);
  };
  const { dom, errors } = await loadChess(fetchImpl, null, JSON.stringify(saved));
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector("#setupModal").classList.contains("show"), true);
    assert.equal(document.querySelector("#startPane").hidden, false);
    assert.ok(document.querySelector("#modePvp"));
    assert.ok(document.querySelector("#modeCpu"));
    assert.ok(document.querySelector("#onlineCreateBtn"));
    assert.ok(document.querySelector("#onlineJoinOpenBtn"));
    assert.equal(calls.length, 0);
    assert.equal(dom.window.__chessTestSockets.length, 0);
    assert.match(document.querySelector("#modeText").textContent, /LOCAL PVP/);
    const resume = document.querySelector("#onlineResumeBtn");
    assert.equal(resume.hidden, false);
    assert.match(resume.textContent, /ABC234/);

    resume.click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/api\/chess\/rooms\/ABC234\/join$/);
    assert.deepEqual(JSON.parse(calls[0].options.body), { reconnectToken: saved.token });
    assert.equal(document.querySelector("#setupModal").classList.contains("show"), false);
    assert.match(document.querySelector("#modeText").textContent, /ONLINE ABC234/);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally {
    dom.window.close();
  }
});

test("a failed explicit online resume leaves local and CPU choices available", async () => {
  const saved = { code: "ABC234", token: "r".repeat(43) };
  const fetchImpl = async () => { throw new Error("Network unavailable"); };
  const { dom, errors } = await loadChess(fetchImpl, null, JSON.stringify(saved));
  try {
    const { document } = dom.window;
    const resume = document.querySelector("#onlineResumeBtn");
    resume.click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.equal(document.querySelector("#setupModal").classList.contains("show"), true);
    assert.equal(document.querySelector("#startPane").hidden, false);
    assert.equal(resume.disabled, false);
    assert.match(document.querySelector("#onlineSetupStatus").textContent, /Network unavailable/);

    document.querySelector("#modePvp").click();
    assert.match(document.querySelector("#modeText").textContent, /LOCAL PVP/);
    assert.notEqual(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"), null, "a dormant recoverable room is preserved while its transient transport pin is released");
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally {
    dom.window.close();
  }
});

test("online creation enters the shared board and exposes room/reconnect state", async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/api/chess/rooms")) {
      return { ok: true, status: 200, async json() { return { ok: true, token: "t".repeat(43), side: "w", room: room("w") }; } };
    }
    if (String(url).endsWith("/actions")) {
      return { ok: true, status: 200, async json() { return { ok: true, room: room("w") }; } };
    }
    throw new Error("unexpected fetch " + url);
  };
  const { dom, errors } = await loadChess(fetchImpl);
  const { document } = dom.window;
  document.querySelector("#onlineCreateBtn").click();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /arcade-chess\.jonathanjablon\.workers\.dev\/api\/chess\/rooms$/);
  assert.match(document.querySelector("#modeText").textContent, /ONLINE ABC234/);
  assert.equal(document.querySelector("#onlineBar").classList.contains("show"), true);
  assert.match(document.querySelector("#onlineRoomCode").textContent, /ABC234/);
  const session = JSON.parse(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"));
  assert.deepEqual(session, { code: "ABC234", token: "t".repeat(43), transport: "cloudflare" });
  tapSquare(dom.window, 12);
  tapSquare(dom.window, 28);
  await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[1].options.body), { type: "move", expectedVersion: 2, uci: "e2e4" });
  assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  dom.window.close();
});

test("online join uses a roomy native field and preserves typed character order", async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/api/chess/rooms/ABC234/join")) {
      return { ok: true, status: 200, async json() { return { ok: true, token: "b".repeat(43), side: "b", room: room("b") }; } };
    }
    throw new Error("unexpected fetch " + url);
  };
  const { dom, errors } = await loadChess(fetchImpl);
  try {
    const { document, Event } = dom.window;

    assert.equal(document.querySelector(".startCard.online input"), null);
    document.querySelector("#onlineJoinOpenBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
    assert.equal(document.querySelector("#joinPane").hidden, false);
    const input = document.querySelector("#onlineJoinCode");
    assert.equal(document.activeElement, input);
    assert.equal(input.readOnly, false);
    assert.equal(input.inputMode, "text");

    for (const character of "ABCDE") {
      input.value += character;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    assert.equal(input.value, "ABCDE");
    document.querySelector("#onlineJoinForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert.equal(calls.length, 0);
    assert.match(document.querySelector("#onlineJoinStatus").textContent, /valid six-character/i);

    document.querySelector("#onlineJoinBack").click();
    assert.equal(document.querySelector("#joinPane").hidden, true);
    assert.equal(document.querySelector("#startPane").hidden, false);
    document.querySelector("#onlineJoinOpenBtn").click();
    input.value = "abc234";
    document.querySelector("#onlineJoinForm").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
    assert.equal(calls.length,0);
    assert.match(document.querySelector("#onlineJoinStatus").textContent,/name/i);
    document.querySelector("#chessJoinName").value="Morgan";
    document.querySelector("#onlineJoinForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));

    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/api\/chess\/rooms\/ABC234\/join$/);
    assert.deepEqual(JSON.parse(calls[0].options.body), {username:"Morgan"});
    assert.equal(input.value, "ABC234");
    assert.match(document.querySelector("#modeText").textContent, /ONLINE ABC234/);
    assert.notEqual(document.activeElement, input);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally {
    dom.window.close();
  }
});

test("out-of-order online snapshots cannot roll the board back", async () => {
  const initial = room("w");
  const fetchImpl = async (url) => {
    if (!String(url).endsWith("/api/chess/rooms")) throw new Error("unexpected fetch " + url);
    return { ok: true, status: 200, async json() { return { ok: true, token: "t".repeat(43), side: "w", room: initial }; } };
  };
  const { dom, errors } = await loadChess(fetchImpl);
  const { document } = dom.window;
  document.querySelector("#onlineCreateBtn").click();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
  const advanced = room("w");
  advanced.version = 3;
  advanced.game.board[12] = null;
  advanced.game.board[28] = "P";
  advanced.game.turn = "b";
  advanced.game.moves = [{ uci: "e2e4", san: "e4", from: "e2", to: "e4", promotion: null }];
  const socket = dom.window.__chessTestSockets[0];
  socket.emit("message", { data: JSON.stringify({ type: "state", room: advanced }) });
  socket.emit("message", { data: JSON.stringify({ type: "state", room: initial }) });
  assert.equal(document.querySelector("#turnText").textContent, "BLACK");
  assert.equal(document.querySelector("#plyMax").textContent, "1");
  assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  dom.window.close();
});

test("entering an online room preserves the in-progress local game for loading", async () => {
  const fetchImpl = async (url) => {
    if (!String(url).endsWith("/api/chess/rooms")) throw new Error("unexpected fetch " + url);
    return { ok: true, status: 200, async json() { return { ok: true, token: "t".repeat(43), side: "w", room: room("w") }; } };
  };
  const { dom, errors } = await loadChess(fetchImpl);
  const { document } = dom.window;
  document.querySelector("#modePvp").click();
  tapSquare(dom.window, 12);
  tapSquare(dom.window, 28);
  document.querySelector("#newBtn").click();
  document.querySelector("#onlineCreateBtn").click();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
  document.querySelector("#saveBtn").click();
  const saved = JSON.parse(dom.window.localStorage.getItem("arcade_chess_save_v1"));
  assert.equal(saved.settings.mode, "pvp");
  assert.equal(saved.moves.length, 1);
  assert.equal(saved.moves[0].from, 12);
  assert.equal(saved.moves[0].to, 28);
  assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  dom.window.close();
});

test("a deliberately replaced online socket cannot start a duplicate reconnect loop", async () => {
  let creates = 0;
  const fetchImpl = async (url) => {
    if (!String(url).endsWith("/api/chess/rooms")) throw new Error("unexpected fetch " + url);
    const code = creates++ === 0 ? "ABC234" : "XYZ789";
    return { ok: true, status: 200, async json() { return { ok: true, token: code.repeat(8), side: "w", room: room("w", code) }; } };
  };
  const { dom, errors } = await loadChess(fetchImpl);
  const { document } = dom.window;
  document.querySelector("#onlineCreateBtn").click();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
  document.querySelector("#onlineCreateBtn").click();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 950));
  assert.equal(dom.window.__chessTestSockets.length, 2);
  assert.match(dom.window.__chessTestSockets[1].url, /XYZ789/);
  assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  dom.window.close();
});

test("switching an active online Chess game to local or CPU leaves authoritatively first", async () => {
  const calls = [];
  let createCount = 0;
  let failLeave = true;
  const resetEvents = [];
  const bridge = {
    getStatus() { return { effectiveTransport: "nearby", nearby: true, connected: 2 }; },
    onStatus() { return () => {}; },
    resetRoomTransport() { resetEvents.push("reset"); },
    pinRoomTransport(value) { return value; },
    invite() {}, goHome() {}
  };
  const fetchImpl = async (url, options = {}) => {
    const path = String(url), body = options.body ? JSON.parse(options.body) : null;
    calls.push({ path, body });
    if (path.endsWith("/api/chess/rooms")) {
      const code = createCount++ ? "XYZ789" : "ABC234";
      return { ok: true, status: 200, async json() { return { ok: true, token: code.repeat(8), side: "w", room: room("w", code) }; } };
    }
    if (path.endsWith("/actions") && body?.type === "leave") {
      if (failLeave) return { ok: false, status: 503, async json() { return { ok: false, error: "Temporary outage" }; } };
      return { ok: true, status: 200, async json() { return { ok: true, room: null }; } };
    }
    throw new Error("unexpected fetch " + path);
  };
  const { dom, errors } = await loadChess(fetchImpl, null, null, undefined, bridge);
  try {
    const { document } = dom.window;
    document.querySelector("#onlineCreateBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    document.querySelector("#newBtn").click();
    document.querySelector("#modePvp").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    const firstLeave = calls.find((call) => call.body?.type === "leave");
    assert.deepEqual(firstLeave.body, { type: "leave", expectedVersion: 2 });
    assert.match(document.querySelector("#modeText").textContent, /ONLINE ABC234/, "a transient leave failure cannot silently abandon the authoritative room");
    assert.notEqual(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"), null);

    failLeave = false;
    document.querySelector("#modePvp").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    assert.match(document.querySelector("#modeText").textContent, /LOCAL PVP/);
    assert.equal(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"), null);
    assert.ok(resetEvents.length >= 1);

    document.querySelector("#newBtn").click();
    document.querySelector("#onlineCreateBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    document.querySelector("#newBtn").click();
    document.querySelector("#modeCpu").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 30));
    const leaves = calls.filter((call) => call.body?.type === "leave");
    assert.equal(leaves.length, 3, "both the retried local switch and CPU switch leave their active rooms");
    assert.deepEqual(leaves.at(-1).body, { type: "leave", expectedVersion: 2 });
    assert.match(document.querySelector("#modeText").textContent, /CPU/);
    assert.equal(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"), null);
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("failed fresh Chess create/join releases transport but terminal saved resume clears ownership", async () => {
  const resetEvents = [];
  let status = 503;
  const bridge = {
    getStatus() { return { effectiveTransport: "nearby", nearby: true, connected: 2 }; },
    onStatus() { return () => {}; },
    resetRoomTransport() { resetEvents.push("reset"); },
    pinRoomTransport(value) { return value; },
    invite() {}, goHome() {}
  };
  const fetchImpl = async () => ({ ok: false, status, async json() { return { ok: false, error: "room unavailable" }; } });
  const saved = JSON.stringify({ code: "ABC234", token: "r".repeat(43), transport: "cloudflare" });
  const { dom, errors } = await loadChess(fetchImpl, null, saved, undefined, bridge);
  try {
    const { document, Event } = dom.window;
    resetEvents.length = 0;
    document.querySelector("#onlineCreateBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 25));
    assert.equal(resetEvents.length, 1);

    document.querySelector("#onlineJoinOpenBtn").click();
    const input = document.querySelector("#onlineJoinCode");
    document.querySelector("#chessJoinName").value="Morgan";
    input.value = "XYZ789";
    document.querySelector("#onlineJoinForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => dom.window.setTimeout(resolve, 25));
    assert.equal(resetEvents.length, 2, "fresh join failure also releases the unowned transport pin");

    status = 410;
    document.querySelector("#onlineJoinBack").click();
    document.querySelector("#onlineResumeBtn").click();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 25));
    assert.equal(dom.window.localStorage.getItem("arcadeChess_onlineSession_v1"), null);
    assert.equal(resetEvents.length, 3, "terminal resume cleanup releases the persisted authority pin");
    assert.equal(errors.length, 0, errors.map((error) => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("Chess keeps a selected move through a same-version presence update and sends only one pending action", async () => {
  let releaseMove;
  const pending = new Promise(resolve => { releaseMove = resolve; });
  const actions = [];
  const initial = room("w");
  const { dom, errors } = await loadChess(async (url, options = {}) => {
    if (String(url).endsWith("/api/chess/rooms")) return { ok: true, status: 200, async json() { return { ok: true, token: "t".repeat(43), side: "w", room: initial }; } };
    if (String(url).endsWith("/actions")) { actions.push(JSON.parse(options.body)); return pending; }
    throw new Error("unexpected fetch " + url);
  });
  try {
    const { document } = dom.window;
    document.querySelector("#onlineCreateBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    tapSquare(dom.window, 12);
    dom.window.__chessTestSockets[0].emit("message", { data: JSON.stringify({type:"state",room:{...initial,presence:{w:true,b:false}}}) });
    tapSquare(dom.window, 28);
    assert.equal(actions.length, 1, "presence does not clear the selected e2 pawn");
    tapSquare(dom.window, 11); tapSquare(dom.window, 27);
    document.querySelector("#drawBtn").click();
    assert.equal(actions.length, 1, "pending move blocks another move or draw request");
    assert.match(document.querySelector("#statePill").textContent, /Saving/);
    const advanced = room("w");
    advanced.version = 3; advanced.game.board[12] = null; advanced.game.board[28] = "P"; advanced.game.turn = "b";
    advanced.game.moves = [{uci:"e2e4",san:"e4",from:"e2",to:"e4",promotion:null}];
    releaseMove({ok:true,status:200,async json(){return {ok:true,room:advanced};}});
    await new Promise(resolve => dom.window.setTimeout(resolve, 30));
    assert.equal(document.querySelector("#turnText").textContent,"BLACK");
    assert.equal(errors.length,0,errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});

test("Chess ignores replaced socket events and delayed actions from a previous room", async () => {
  let creates = 0, releaseMove;
  const pending = new Promise(resolve => { releaseMove = resolve; });
  const { dom, errors } = await loadChess(async (url) => {
    if (String(url).endsWith("/api/chess/rooms")) {
      const code = creates++ ? "XYZ789" : "ABC234";
      return {ok:true,status:200,async json(){return {ok:true,token:code.repeat(8),side:"w",room:room("w",code)};}};
    }
    if (String(url).endsWith("/actions")) return pending;
    throw new Error("unexpected fetch " + url);
  });
  try {
    const { document } = dom.window;
    document.querySelector("#onlineCreateBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve,30));
    const replaced = dom.window.__chessTestSockets[0];
    tapSquare(dom.window,12); tapSquare(dom.window,28);
    document.querySelector("#onlineCreateBtn").click();
    await new Promise(resolve => dom.window.setTimeout(resolve,30));
    const old = room("w"); old.version = 99; old.game.turn = "b";
    replaced.emit("open",{});
    replaced.emit("message",{data:JSON.stringify({type:"state",room:old})});
    releaseMove({ok:true,status:200,async json(){return {ok:true,room:old};}});
    await new Promise(resolve => dom.window.setTimeout(resolve,30));
    assert.match(document.querySelector("#modeText").textContent,/XYZ789/);
    assert.equal(document.querySelector("#turnText").textContent,"WHITE");
    assert.equal(errors.length,0,errors.map(error => error.message).join("\n"));
  } finally { dom.window.close(); }
});
