import { randomToken, tokenHash } from "./room-model.js";
import { applyGameBot, publicGameBot, publicGameBotSettings } from "./chat-game-bot.js";

import { createGuessWhoState, applyGuessWhoAction, publicGuessWhoState } from "./guess-who-authority.js";
import { createTanksState, applyTanksAction, publicTanksState } from "./tanks-authority.js";
import { createUpwordsState, applyUpwordsAction, publicUpwordsState } from "./upwords-authority.js";
import { validateSharedCheckpoint, validateSharedActivityAction } from "./shared-activity-validator.js";

const ROOM_KEY = "room";
const MAX_STATE_BYTES = 256 * 1024;
const MAX_RESULT_BYTES = 16 * 1024;
const MAX_CHAT_MESSAGES = 100;
const MAX_CHAT_LENGTH = 500;
// Keep the complete chat snapshot below Nearby's 64 KiB room limit, including
// member metadata. Images travel with the room on both transports and require
// neither an upload service nor a separate credential or storage bucket.
const MAX_CHAT_IMAGE_BYTES = 24 * 1024;
const MAX_CHAT_IMAGE_DIMENSION = 1280;
const MAX_CHAT_HISTORY_BYTES = 48 * 1024;
// Tanks shots also carry bounded animation paths. Reserve room in Nearby's
// 64 KiB snapshot for the next shot, even after a long conversation.
// Upwords uses the same budget for its bounded board and recent move history.
const MAX_TANKS_CHAT_HISTORY_BYTES = 16 * 1024;
const MAX_DEPARTED_MEMBERS = 32;
// Internet Chat v2 has no fixed seat count. Bound the serialized storage record
// instead; Nearby and all original game rooms retain their original limits.
const MAX_CHAT_ROOM_BYTES = 1024 * 1024;
const CHAT_COLORS = ["violet","blue","green","pink","orange","slate"];
const CHAT_FONTS = ["simple","classic","mono","rounded"];
const CHAT_SIZES = ["small","medium","large"];
const CHAT_REACTIONS = ["👍","❤️","😂","😮","😢","🎉","🔥","👎"];
function chatStyle(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw httpError(400,"Invalid message style");
  const { color, font, size } = value;
  if (!CHAT_COLORS.includes(color) || !CHAT_FONTS.includes(font) || !CHAT_SIZES.includes(size)) throw httpError(400,"Invalid message style");
  return { color, font, size };
}
function chatItem(room, id) {
  if (typeof id !== "string") throw httpError(400,"Select a message");
  const item = room.chat.find(message => message.id === id);
  if (!item) throw httpError(404,"That message is no longer in recent history");
  return item;
}
function trimChat(room) {
  if (room.chat.length > MAX_CHAT_MESSAGES) room.chat.splice(0, room.chat.length - MAX_CHAT_MESSAGES);
  if (room.game === "chat") while (room.chat.length > 1 && jsonBytes(room.chat, "Chat history") > MAX_CHAT_HISTORY_BYTES) room.chat.shift();
  if (room.pinnedMessageId && !room.chat.some(message => message.id === room.pinnedMessageId)) room.pinnedMessageId = null;
}
function chatRoomName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g," ");
  if (!name || name.length > 40 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name)) throw httpError(400,"Room name must be 1-40 characters");
  return name;
}
const CHAT_MIN_INTERVAL_MS = 350;
const CHAT_BURST_WINDOW_MS = 10_000;
const CHAT_BURST_LIMIT = 12;
const USERNAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{0,23}$/u;

export const GAME_TYPES = Object.freeze({
  "shared-activity": Object.freeze({ minPlayers: 1, minSeats: 2, maxSeats: 8 }),
  "guess-who": Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 2 }),
  tanks: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 2 }),
  upwords: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 2 }),
  sorry: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 4 }),
  monopoly: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 6 }),
  memory: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 4 }),
  "tic-tac-toe": Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 2 }),
  dots: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 4 }),
  checkers: Object.freeze({ minPlayers: 2, minSeats: 2, maxSeats: 2 }),
  chat: Object.freeze({ minPlayers: 1, minSeats: 1, maxSeats: 32 })
});

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function nowIso() {
  return new Date().toISOString();
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomId(prefix) {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return `${prefix}_${base64Url(bytes)}`;
}

function activeMembers(room) {
  return room.members.filter((member) => !member.leftAt);
}

function compactMembers(room) {
  const active = activeMembers(room);
  const departed = room.members.filter((member) => member.leftAt).sort((a, b) => String(b.leftAt).localeCompare(String(a.leftAt))).slice(0, MAX_DEPARTED_MEMBERS);
  room.members = [...active, ...departed];
}

function memberAtSeat(room, seat) {
  return activeMembers(room).find((member) => member.seat === seat) || null;
}

function nextOccupiedSeat(room, afterSeat) {
  const seats = activeMembers(room).map((member) => member.seat).sort((a, b) => a - b);
  if (!seats.length) return null;
  return seats.find((seat) => seat > afterSeat) ?? seats[0];
}

function requireExactVersion(room, action) {
  const expectedVersion = Number(action?.expectedVersion);
  if (!Number.isInteger(expectedVersion) || expectedVersion !== room.version) {
    throw httpError(409, "Room state changed; refresh and try again");
  }
}

function jsonBytes(value, label) {
  let serialized;
  try { serialized = JSON.stringify(value); }
  catch { throw httpError(400, `${label} must be valid JSON`); }
  if (serialized === undefined) throw httpError(400, `${label} must be valid JSON`);
  return new TextEncoder().encode(serialized).byteLength;
}

function validatedJson(value, label, maxBytes) {
  if (jsonBytes(value, label) > maxBytes) throw httpError(413, `${label} is too large`);
  return value;
}

export function normalizeUsername(value) {
  const username = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!USERNAME_PATTERN.test(username)) {
    throw httpError(400, "Username must be 1-24 letters, numbers, spaces, apostrophes, periods, underscores, or hyphens");
  }
  return username;
}

function normalizeChatText(value, allowEmpty = false) {
  const text = String(value ?? "").replace(/\r\n?/g, "\n").trim();
  if (!text && !allowEmpty) throw httpError(400, "Message cannot be empty");
  if (text.length > MAX_CHAT_LENGTH) throw httpError(413, `Message cannot exceed ${MAX_CHAT_LENGTH} characters`);
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw httpError(400, "Message contains unsupported control characters");
  return text;
}

function rasterDimensions(bytes, mime) {
  const u32 = (index) => (bytes[index] * 0x1000000 + (bytes[index + 1] << 16) + (bytes[index + 2] << 8) + bytes[index + 3]);
  if (mime === "image/png" && bytes.length >= 33 && [137,80,78,71,13,10,26,10].every((byte, index) => bytes[index] === byte) && String.fromCharCode(...bytes.slice(12,16)) === "IHDR") {
    return [u32(16), u32(20)];
  }
  if (mime === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217) {
    let index = 2;
    while (index + 3 < bytes.length) {
      if (bytes[index++] !== 255) return null;
      while (bytes[index] === 255) index++;
      const marker = bytes[index++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const length = (bytes[index] << 8) | bytes[index + 1];
      if (length < 2 || index + length > bytes.length) return null;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker) && length >= 8) return [(bytes[index + 5] << 8) | bytes[index + 6], (bytes[index + 3] << 8) | bytes[index + 4]];
      index += length;
    }
  }
  if (mime === "image/webp" && bytes.length >= 30 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") {
    const kind = String.fromCharCode(...bytes.slice(12,16));
    if (kind === "VP8X") return [1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16), 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16)];
    if (kind === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) return [((bytes[27] << 8) | bytes[26]) & 0x3fff, ((bytes[29] << 8) | bytes[28]) & 0x3fff];
    if (kind === "VP8L" && bytes[20] === 0x2f) return [1 + bytes[21] + ((bytes[22] & 0x3f) << 8), 1 + (bytes[22] >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10)];
  }
  return null;
}

export function normalizeChatImage(value) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.dataUrl !== "string") throw httpError(400, "Image must be a compressed raster image");
  if (value.dataUrl.length > MAX_CHAT_IMAGE_BYTES) throw httpError(413, "Image is too large; choose a smaller image");
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value.dataUrl);
  if (!match || match[2].length % 4 !== 0) throw httpError(400, "Only JPEG, PNG, and WebP images are supported");
  let binary;
  try { binary = atob(match[2]); } catch { throw httpError(400, "Image data is invalid"); }
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const dimensions = rasterDimensions(bytes, match[1]);
  if (!dimensions || dimensions.some((dimension) => !Number.isInteger(dimension) || dimension < 1 || dimension > MAX_CHAT_IMAGE_DIMENSION)) throw httpError(400, "Image dimensions are invalid or too large");
  if (value.width !== dimensions[0] || value.height !== dimensions[1]) throw httpError(400, "Image dimensions do not match the image data");
  return { dataUrl: value.dataUrl, width: dimensions[0], height: dimensions[1] };
}

function normalizeGame(value) {
  const game = String(value ?? "").trim().toLowerCase();
  if (!GAME_TYPES[game]) throw httpError(400, "Unsupported game type");
  return game;
}

function normalizeMaxPlayers(game, value) {
  const config = GAME_TYPES[game];
  const fallback = config.maxSeats;
  const maxPlayers = value === undefined || value === null || value === "" ? fallback : Number(value);
  if (!Number.isInteger(maxPlayers) || maxPlayers < config.minSeats || maxPlayers > config.maxSeats) {
    throw httpError(400, `${game} rooms support ${config.minSeats}-${config.maxSeats} players`);
  }
  return maxPlayers;
}

export class GenericRoomModel {
  constructor(storage) {
    this.storage = storage;
  }

  async load() {
    return await this.storage.get(ROOM_KEY) || null;
  }

  async save(room) {
    room.updatedAt = nowIso();
    if (room.chatFeatures === 2 && jsonBytes(room, "Room") > MAX_CHAT_ROOM_BYTES) throw httpError(413, "Room storage is full");
    await this.storage.put(ROOM_KEY, room);
    return room;
  }

  memberForHash(room, hash, includeLeft = false) {
    if (!hash) return null;
    return room.members.find((member) => member.tokenHash === hash && (includeLeft || !member.leftAt)) || null;
  }

  async loadForToken(token, includeLeft = false) {
    // Hash before reading storage. A non-storage await after load could reopen the
    // Durable Object input gate and let another request mutate this room first.
    const hash = await tokenHash(token);
    const room = await this.load();
    return { room, member: room ? this.memberForHash(room, hash, includeLeft) : null };
  }

  ensureUniqueUsername(room, username, excludingPlayerId = null) {
    const collision = activeMembers(room).some((member) => member.playerId !== excludingPlayerId && member.username.localeCompare(username, undefined, { sensitivity: "accent" }) === 0);
    if (collision) throw httpError(409, "That username is already in use in this room");
  }

  async create({ code, game: gameValue, username: usernameValue, maxPlayers: requestedMaxPlayers, state = null, facePool = null, cloudChat = false }) {
    const game = normalizeGame(gameValue);
    const username = normalizeUsername(usernameValue);
    const expandedChat = game === "chat" && cloudChat === true;
    const maxPlayers = expandedChat ? null : normalizeMaxPlayers(game, requestedMaxPlayers);
    validatedJson(state, "State", MAX_STATE_BYTES);
    if (game === "shared-activity") validateSharedCheckpoint(state);
    if (game === "guess-who" && state !== null) throw httpError(400, "Guess Who state is created by the room authority");
    if (game === "tanks" && state !== null) throw httpError(400, "Tanks state is created by the room authority");
    if (game === "upwords" && state !== null) throw httpError(400, "Upwords state is created by the room authority");
    const token = randomToken();
    const reconnectHash = await tokenHash(token);
    if (await this.load()) throw httpError(409, "Room already exists");
    const playerId = randomId("p");
    const timestamp = nowIso();
    const room = {
      schema: 1,
      code,
      game,
      version: 1,
      revision: 1,
      chatVersion: 0,
      status: game === "chat" ? "active" : "lobby",
      hostPlayerId: playerId,
      minPlayers: GAME_TYPES[game].minPlayers,
      maxPlayers,
      ...(game === "guess-who" && facePool === 1 ? {facePool:1} : {}),
      ...(expandedChat ? { chatFeatures: 2, roomName: "Arcade Chat", locked: false, pinnedMessageId: null } : {}),
      members: [{
        playerId,
        seat: 0,
        username,
        tokenHash: reconnectHash,
        joinedAt: timestamp,
        leftAt: null,
        lastChatAt: 0,
        chatWindowStartedAt: 0,
        chatWindowCount: 0
      }],
      turn: null,
      state: game === "guess-who" ? createGuessWhoState() : game === "tanks" ? createTanksState() : game === "upwords" ? createUpwordsState() : state,
      result: null,
      chat: [],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    await this.save(room);
    return { code, token, playerId, seat: 0, room: this.public(room, playerId) };
  }

  async join({ username: usernameValue, facePool = null, reconnectToken = null, activity = null }) {
    const preparedToken = reconnectToken || randomToken();
    const preparedHash = await tokenHash(preparedToken);
    const room = await this.load();
    if (!room) throw httpError(404, "Room not found");
    if (room.game === "shared-activity" && activity !== null && activity !== room.state?.activity) throw httpError(409, "This room belongs to another activity");
    if (room.game === "guess-who" && room.facePool === 1 && facePool !== 1) throw httpError(409, "Refresh Arcade to join this shuffled Guess Who game.");
    if (reconnectToken) {
      const member = this.memberForHash(room, preparedHash);
      if (!member) throw httpError(401, "Reconnect token is not valid for this room");
      return { code: room.code, token: reconnectToken, playerId: member.playerId, seat: member.seat, room: this.public(room, member.playerId) };
    }
    if (room.game !== "chat" && room.game !== "shared-activity" && room.status !== "lobby") throw httpError(409, "This game has already started");
    if (room.game === "shared-activity" && room.status === "finished") throw httpError(410, "This shared activity has closed");
    const members = activeMembers(room);
    if (room.game === "chat" && room.status === "finished" && !members.length) throw httpError(410, "This chat room has closed");
    if (room.chatFeatures === 2 && room.locked) throw httpError(403, "This room is locked by its host");
    if (room.chatFeatures !== 2 && members.length >= room.maxPlayers) throw httpError(409, "This room is full");
    const username = normalizeUsername(usernameValue);
    this.ensureUniqueUsername(room, username);
    let seat = 0;
    const occupied = new Set(members.map((member) => member.seat));
    while (occupied.has(seat)) seat++;
    if (room.chatFeatures !== 2 && seat >= room.maxPlayers) throw httpError(409, "This room is full");
    const token = preparedToken;
    const member = {
      playerId: randomId("p"),
      seat,
      username,
      tokenHash: preparedHash,
      joinedAt: nowIso(),
      leftAt: null,
      lastChatAt: 0,
      chatWindowStartedAt: 0,
      chatWindowCount: 0
    };
    room.members.push(member);
    room.version++;
    room.revision++;
    await this.save(room);
    return { code: room.code, token, playerId: member.playerId, seat, room: this.public(room, member.playerId) };
  }

  public(room, viewerPlayerId = null, connectedPlayerIds = new Set()) {
    const connected = connectedPlayerIds instanceof Set ? connectedPlayerIds : new Set(connectedPlayerIds || []);
    const members = activeMembers(room).sort((a, b) => a.seat - b.seat).map((member) => ({
      playerId: member.playerId,
      seat: member.seat,
      username: member.username,
      connected: connected.has(member.playerId),
      joinedAt: member.joinedAt,
      ...(room.chatFeatures === 2 ? { style: member.style || null, readThrough: Number(member.readThrough || 0) } : {})
    }));
    const viewer = room.members.find((member) => member.playerId === viewerPlayerId) || null;
    return {
      code: room.code,
      game: room.game,
      version: room.version,
      revision: room.revision,
      chatVersion: room.chatVersion,
      status: room.status,
      ready: members.length >= room.minPlayers,
      hostPlayerId: room.hostPlayerId,
      minPlayers: room.minPlayers,
      maxPlayers: room.maxPlayers,
      ...(room.chatFeatures === 2 ? { chatFeatures: 2, gameBotProtocol: 1, gameBot: publicGameBot(room, viewerPlayerId), gameBotSettings: publicGameBotSettings(room), roomName: room.roomName, locked: !!room.locked, pinnedMessageId: room.pinnedMessageId || null } : {}),
      playerId: viewer?.playerId || null,
      seat: viewer?.seat ?? null,
      members,
      presence: Object.fromEntries(members.map((member) => [member.playerId, member.connected])),
      turn: room.turn,
      state: room.game === "guess-who" ? publicGuessWhoState(room, viewerPlayerId) : room.game === "tanks" ? publicTanksState(room) : room.game === "upwords" ? publicUpwordsState(room, viewerPlayerId) : room.state,
      result: room.result,
      chat: room.chat,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt
    };
  }

  async state(token, connectedPlayerIds) {
    const hash = await tokenHash(token);
    const room = await this.load();
    if (!room) throw httpError(404, "Room not found");
    const member = this.memberForHash(room, hash);
    if (!member) throw httpError(401, "Invalid room token");
    return this.public(room, member.playerId, connectedPlayerIds);
  }

  async act(token, action, connectedPlayerIds) {
    const hash = await tokenHash(token);
    const room = await this.load();
    if (!room) throw httpError(404, "Room not found");
    const member = this.memberForHash(room, hash, action?.type === "leave");
    if (!member) throw httpError(401, "Invalid room token");
    return await this.actForMember(room, member, action, connectedPlayerIds);
  }

  async actAsPlayer(playerId, action, connectedPlayerIds) {
    const room = await this.load();
    if (!room) throw httpError(404, "Room not found");
    const member = activeMembers(room).find((candidate) => candidate.playerId === playerId) || null;
    if (!member) throw httpError(401, "Invalid room player");
    return await this.actForMember(room, member, action, connectedPlayerIds);
  }

  async actForMember(room, member, action, connectedPlayerIds) {
    if (!action || typeof action !== "object" || Array.isArray(action)) throw httpError(400, "Action must be an object");
    const type = action.type;
    if (room.game === "shared-activity") validateSharedActivityAction(room, member, action);

    if (type === "leave" && member.leftAt) return this.public(room, member.playerId, connectedPlayerIds);

    if (type === "chat") {
      if (action.image != null && room.game !== "chat") throw httpError(400, "Images can be shared in Arcade Chat rooms");
      const image = normalizeChatImage(action.image);
      const text = normalizeChatText(action.text, !!image);
      const clientMessageId = action.clientMessageId;
      if (clientMessageId !== undefined && (typeof clientMessageId !== "string" || !/^[A-Za-z0-9_-]{12,64}$/.test(clientMessageId))) throw httpError(400, "Message identifier is invalid");
      // A retry after a dropped HTTP response must not append a second copy.
      if (clientMessageId && room.chat.some((message) => message.playerId === member.playerId && message.clientMessageId === clientMessageId)) return this.public(room, member.playerId, connectedPlayerIds);
      const reply = room.chatFeatures === 2 && action.replyTo ? chatItem(room, action.replyTo) : null;
      if (reply?.deletedAt) throw httpError(409,"That message has been deleted");
      const timestamp = Date.now();
      if (timestamp - Number(member.lastChatAt || 0) < CHAT_MIN_INTERVAL_MS) throw httpError(429, "Please wait a moment before sending another message");
      if (!member.chatWindowStartedAt || timestamp - member.chatWindowStartedAt >= CHAT_BURST_WINDOW_MS) {
        member.chatWindowStartedAt = timestamp;
        member.chatWindowCount = 0;
      }
      if (member.chatWindowCount >= CHAT_BURST_LIMIT) throw httpError(429, "Too many messages; please pause before chatting again");
      member.lastChatAt = timestamp;
      member.chatWindowCount++;
      room.chat.push({
        id: randomId("m"),
        playerId: member.playerId,
        seat: member.seat,
        username: member.username,
        text,
        ...(image ? { image } : {}),
        ...(clientMessageId ? { clientMessageId } : {}),
        ...(room.chatFeatures === 2 ? { sequence: room.chatVersion + 1, ...(member.style ? { style: member.style } : {}), ...(reply ? { replyTo: reply.id } : {}) } : {}),
        createdAt: nowIso()
      });
      trimChat(room);
      if (room.game === "tanks" || room.game === "upwords") while (room.chat.length > 1 && jsonBytes(room.chat, "Chat history") > MAX_TANKS_CHAT_HISTORY_BYTES) room.chat.shift();
    } else if (room.chatFeatures === 2 && typeof type === "string" && type.startsWith("chat-")) {
      const hostOnly = ["chat-room-name","chat-lock","chat-kick","chat-pin"];
      if (hostOnly.includes(type) && room.hostPlayerId !== member.playerId) throw httpError(403,"Only the room host can do that");
      const stamp = Date.now();
      if (type !== "chat-read" && stamp - Number(member.lastChatActionAt || 0) < 150) throw httpError(429,"Please wait a moment");
      if (type.startsWith("chat-bot-")) {
        applyGameBot(room, member, action, connectedPlayerIds);
      } else if (type === "chat-style") {
        member.style = chatStyle(action.style);
      } else if (type === "chat-read") {
        const target = chatItem(room, action.messageId);
        if (!target.sequence || target.sequence <= Number(member.readThrough || 0)) return this.public(room, member.playerId, connectedPlayerIds);
        member.readThrough = target.sequence;
      } else if (type === "chat-room-name") {
        room.roomName = chatRoomName(action.name);
      } else if (type === "chat-lock") {
        if (typeof action.locked !== "boolean") throw httpError(400,"Invalid room lock");
        room.locked = action.locked;
      } else if (type === "chat-kick") {
        const target = activeMembers(room).find(candidate => candidate.playerId === action.playerId);
        if (!target || target.playerId === member.playerId) throw httpError(400,"Select another room member");
        target.leftAt = nowIso();
        compactMembers(room);
      } else if (type === "chat-pin") {
        if (action.messageId == null) room.pinnedMessageId = null;
        else {
          const item = chatItem(room,action.messageId);
          if (item.deletedAt) throw httpError(409,"That message has been deleted");
          room.pinnedMessageId = item.id;
        }
      } else if (["chat-edit","chat-delete","chat-react"].includes(type)) {
        const item = chatItem(room,action.messageId);
        if (type !== "chat-react" && item.playerId !== member.playerId) throw httpError(403,"You can only change your own messages");
        if (item.deletedAt) throw httpError(409,"That message has been deleted");
        if (type === "chat-edit") {
          item.text = normalizeChatText(action.text, !!item.image);
          item.editedAt = nowIso();
        } else if (type === "chat-delete") {
          item.text = "";
          delete item.image;
          delete item.reactions;
          delete item.replyTo;
          item.deletedAt = nowIso();
          if (room.pinnedMessageId === item.id) room.pinnedMessageId = null;
        } else {
          if (!CHAT_REACTIONS.includes(action.emoji) || typeof action.selected !== "boolean") throw httpError(400,"Invalid reaction");
          const reactions = Array.isArray(item.reactions) ? item.reactions : [];
          item.reactions = reactions.filter(reaction => reaction.playerId !== member.playerId);
          if (action.selected) item.reactions.push({ playerId: member.playerId, emoji: action.emoji });
          if (jsonBytes(item,"Message") > MAX_CHAT_HISTORY_BYTES) throw httpError(413,"Message reaction storage is full");
        }
      } else {
        throw httpError(400,"Unknown chat action");
      }
      if (type !== "chat-read") member.lastChatActionAt = stamp;
      trimChat(room);
    } else {
      // Board counts are tied to a round. They update the revision without invalidating concurrent questions.
      if (type !== "leave" && !(room.game === "guess-who" && type === "card-count")) requireExactVersion(room, action);
      if (room.game === "guess-who" && type !== "leave") {
        applyGuessWhoAction(room, member, action);
      } else if (room.game === "tanks" && type !== "leave") {
        applyTanksAction(room, member, action);
      } else if (room.game === "upwords" && type !== "leave") {
        applyUpwordsAction(room, member, action);
      } else if (type === "start") {
        if (room.game === "chat") throw httpError(409, "Chat rooms are already active");
        if (room.status !== "lobby") throw httpError(409, "Game is not waiting to start");
        if (room.hostPlayerId !== member.playerId) throw httpError(403, "Only the room host can start the game");
        if (activeMembers(room).length < room.minPlayers) throw httpError(409, "Not enough players have joined");
        if (Object.hasOwn(action, "state")) room.state = validatedJson(action.state, "State", MAX_STATE_BYTES);
        const firstSeat = action.firstSeat === undefined ? activeMembers(room)[0].seat : Number(action.firstSeat);
        const first = Number.isInteger(firstSeat) ? memberAtSeat(room, firstSeat) : null;
        if (!first) throw httpError(400, "First seat must belong to a player in this room");
        room.status = "active";
        room.result = null;
        room.turn = { seat: first.seat, playerId: first.playerId, number: 1 };
      } else if (type === "claim-controls" && room.game === "shared-activity") {
        if (room.status !== "active" || !room.turn) throw httpError(409, "Shared activity is not active");
        const present = connectedPlayerIds instanceof Set ? connectedPlayerIds : new Set(connectedPlayerIds || []);
        if (present.has(room.turn.playerId)) throw httpError(409, "The current controller is still connected. Ask them to pass controls");
        room.turn = { seat: member.seat, playerId: member.playerId, number: room.turn.number + 1 };
      } else if (type === "state") {
        if (room.game === "chat") throw httpError(409, "Chat rooms do not have game state turns");
        if (room.status !== "active" || !room.turn) throw httpError(409, "Game is not active");
        if (room.turn.playerId !== member.playerId) throw httpError(403, "It is not your turn");
        if (!Object.hasOwn(action, "state")) throw httpError(400, "State action requires a state snapshot");
        room.state = validatedJson(action.state, "State", MAX_STATE_BYTES);
        if (action.finish === true) {
          room.result = validatedJson(action.result ?? null, "Result", MAX_RESULT_BYTES);
          room.status = "finished";
          room.turn = null;
        } else {
          const nextSeat = action.nextSeat === undefined ? member.seat : Number(action.nextSeat);
          const next = Number.isInteger(nextSeat) ? memberAtSeat(room, nextSeat) : null;
          if (!next) throw httpError(400, "Next seat must belong to a player in this room");
          room.turn = { seat: next.seat, playerId: next.playerId, number: room.turn.number + 1 };
        }
      } else if (type === "restart") {
        if (room.game === "chat") throw httpError(409, "Chat rooms cannot restart a game");
        if (room.hostPlayerId !== member.playerId) throw httpError(403, "Only the room host can restart the game");
        if (room.status !== "finished") throw httpError(409, "The current game must finish before restarting");
        if (activeMembers(room).length < room.minPlayers) throw httpError(409, "Not enough players have joined");
        if (Object.hasOwn(action, "state")) room.state = validatedJson(action.state, "State", MAX_STATE_BYTES);
        const firstSeat = action.firstSeat === undefined ? activeMembers(room)[0].seat : Number(action.firstSeat);
        const first = Number.isInteger(firstSeat) ? memberAtSeat(room, firstSeat) : null;
        if (!first) throw httpError(400, "First seat must belong to a player in this room");
        room.status = "active";
        room.result = null;
        room.turn = { seat: first.seat, playerId: first.playerId, number: 1 };
      } else if (type === "rename") {
        const username = normalizeUsername(action.username);
        this.ensureUniqueUsername(room, username, member.playerId);
        member.username = username;
      } else if (type === "leave") {
        member.leftAt = nowIso();
        const remaining = activeMembers(room);
        if (room.hostPlayerId === member.playerId) room.hostPlayerId = remaining.sort((a, b) => a.seat - b.seat)[0]?.playerId || null;
        if (!remaining.length) {
          room.status = "finished";
          room.turn = null;
          room.result = { type: "abandoned", reason: "all-players-left" };
        } else if (room.status === "active" && room.game !== "chat") {
          if (remaining.length < room.minPlayers) {
            room.status = "finished";
            room.turn = null;
            room.result = { type: "abandoned", reason: "not-enough-players", departedPlayerId: member.playerId };
          } else if (room.turn?.playerId === member.playerId) {
            const seat = nextOccupiedSeat(room, member.seat);
            const next = memberAtSeat(room, seat);
            room.turn = { seat: next.seat, playerId: next.playerId, number: room.turn.number + 1 };
          }
        }
        compactMembers(room);
      } else {
        throw httpError(400, "Unknown action");
      }
    }

    room.revision++;
    if (type === "chat" || type === "chat-edit" || type === "chat-delete" || type === "chat-react") room.chatVersion++;
    else if (!(room.game === "guess-who" && type === "card-count") && type !== "rename" && !(room.chatFeatures === 2 && typeof type === "string" && type.startsWith("chat-"))) room.version++;
    await this.save(room);
    return this.public(room, member.playerId, connectedPlayerIds);
  }
}

export const GENERIC_ROOM_LIMITS = Object.freeze({
  MAX_STATE_BYTES,
  MAX_RESULT_BYTES,
  MAX_CHAT_MESSAGES,
  MAX_CHAT_LENGTH,
  MAX_CHAT_IMAGE_BYTES,
  MAX_CHAT_IMAGE_DIMENSION,
  MAX_CHAT_HISTORY_BYTES,
  MAX_DEPARTED_MEMBERS,
  CHAT_MIN_INTERVAL_MS,
  CHAT_BURST_WINDOW_MS,
  CHAT_BURST_LIMIT
});

// Only return routing metadata. Joining and resuming still go through the
// selected game's normal seat, identity, lock and reconnect checks.
export function roomRoute(room, kind) {
  if (!room) return null;
  if (kind === 'chess') {
    return { game: 'chess', unavailable: room.closedAt || room.game.result?.over ? 'closed' :
      room.blackHash ? 'full' : null };
  }
  const shared = room.game === 'shared-activity';
  const chat = room.game === 'chat';
  const occupied = room.members.filter(member => !member.leftAt).length;
  const unavailable = !occupied || room.status === 'finished' ? 'closed'
    : chat && room.locked ? 'locked'
    : room.chatFeatures !== 2 && occupied >= room.maxPlayers ? 'full'
    : !shared && !chat && room.status !== 'lobby' ? 'started' : null;
  return { game: room.game, ...(shared ? {activity: room.state?.activity} : {}), unavailable };
}

export function chooseRoute(entries) {
  const found = entries.filter(Boolean);
  if (!found.length) throw Object.assign(new Error('This room was not found. Check the code or ask for a new one.'), {status:404});
  if (found.length > 1) throw Object.assign(new Error('More than one game uses this code. Join inside the game instead.'), {status:409});
  return { ok: true, ...found[0] };
}
