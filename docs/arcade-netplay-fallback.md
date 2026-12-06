# Emulator City! synchronized-play fallback

## Behavior

The enabled scope is **NES with FCEUmm**, using either the verified legacy or
WebGL2 variant. N64 and the other cores keep streaming. Their presence in the
game library is not a claim of synchronized-play support.

Streaming remains the default. The host may choose an experimental synchronized
room or switch an existing room to it. A mode switch creates a new private
invitation and preserves the host’s current emulator session. It does not
silently change the mode of already connected guests.

Every synchronized participant, including a spectator, loads the same game
locally. The client checks the exact ROM file SHA-256, EmulatorJS 4.2.3 core,
compatibility variant, console options, and BIOS checksum. Guest library
downloads use the guest’s own storage configuration. No ROM file, storage
credential, or personal save is sent to the signaling service.

Synchronized sessions use a separate reliable, ordered WebRTC data channel.
The host collects each slot owner’s input for a numbered frame and broadcasts
one complete four-port frame. Each emulator’s native main loop is gated until
that frame is available. A three-frame input buffer accommodates normal packet
timing; there is no rollback or prediction. Every 120 frames, all active peers
must report matching game-state checksums before continuing. The host never
accepts a guest’s input for another device’s slot, a stale epoch, or a frame
outside the bounded future window.

The initial state and reconnect checkpoints are split into 12 KiB chunks,
bounded to 64 MiB in total, paced, and verified before native restoration.
Transport messages are limited to 32 KiB of UTF-8 JSON, with a 512 KiB outgoing
queue, bounded message rates, and backpressure. Native state loads are
asynchronous: the frame driver waits until the requested state is actually
restored, then stops at that boundary. Stale asynchronous work cannot activate
a replacement session. Checkpoint files use unique names to avoid old native
cleanup timers deleting newer states.

Slot changes, disconnects, and reconnects require a fresh epoch. A missing
assigned player pauses the room until they return or the host reassigns their
slot. Desynchronization or a stalled connection stops play with a recovery
message. The host can resynchronize or create a streaming room. There is no
automatic selection based only on a ping measurement.

## Preservation and compatibility

Guest native save directories use a temporary memory filesystem. They never
mount the personal IndexedDB save filesystem, import personal cartridge RAM,
or save a received host session into the Arcade save library. The guest flag
survives unsolicited room termination until the emulator has stopped. Host
progress, existing ROM identity, save slots, recent games, controller mappings,
and the `retro/` route remain intact.

Cheats, state restoration, cartridge-save imports, speed controls, and core
option changes are blocked during synchronized play. Existing streaming room
behavior, media capture, unreliable controller delivery, and guest ROM-free
joining remain available. Older durable room records default to streaming.
Old clients cannot join a synchronized room without the supported protocol;
a new client rejects an old server that ignores the requested mode.

No new hosting service, paid plan, or subscription is introduced. Room
coordination still uses the existing Arcade Worker. Gameplay data travels
over WebRTC, directly when possible or through the existing optional TURN
configuration. Initial state transfers and any relayed traffic still consume
network bandwidth. This mode cannot fix a network that requires an unavailable
relay, and it does not eliminate network latency.

## Verification

The focused Node tests exercise delayed and missing input, slow guest
scheduling, slot spoofing, replay, future-frame limits, backpressure,
configuration mismatch, malformed and corrupt states, checkpoint divergence,
recovery, reassignment, cancellation, and room-update stability.

The real-engine suite uses two independent NES WASM instances with an original
controller-reading 6502 test ROM. It checks the legacy and WebGL2 variants,
exact frame gating, delayed peer execution, actual input divergence, native
checkpoint recovery, temporary guest saves, and normal local playback after
the synchronized session ends. The full coordinator is tested with a warm
host state, a lagging guest, ordered messages delayed 30–36 ms each way, 240
actual emulated frames, and matching checkpoints at frames 120 and 240.

Browser UI fixtures cover portrait and landscape menus, default streaming,
mode switching without reloading the host emulator, new invitations,
unsupported cores, mismatched ROMs, private/library/local file selection,
load cancellation, restricted controls, and guest save preservation after a
room ends. These fixture tests do not measure real gameplay latency.

The real WebRTC suite separately checks both streamed rooms and data-only
synchronized rooms. The [strict GitHub Actions browser gate](https://github.com/to-shreds/arcade/actions/runs/46977781568)
passed actual reliable bidirectional data delivery without media tracks, existing
streaming, both real NES engine variants, catalog, shared shell, and the complete
offline package. The local execution environment supplied no ICE candidates;
that local limitation was resolved for release verification by the strict CI run.
No physical Android tablet, Bluetooth controller, cross-network TURN session, or
button-to-screen latency measurement has been performed for this change.

[PR 24](https://github.com/to-shreds/arcade/pull/24) was merged as
`5c4817366c6aaeacfed00c5c99652d0f4ac34b4f`. [Pages publication](https://github.com/to-shreds/arcade/actions/runs/46978719867)
and [Worker publication](https://github.com/to-shreds/arcade/actions/runs/46978723004)
succeeded. Direct live readback matched the full manifest and nine changed
runtime assets. The production probe verified protocol 1, exact sync metadata,
compatible guest joining, older-client rejection, host authority, controller
assignment, and guest/host cleanup. Live snapshot `2.15.0-netplay.1` contains
597 files and 36,178,142 bytes. The live service reports no configured relay;
only direct connections are currently available. Download identity and current
project readiness are recorded in `HANDOFF.md` and the Arcade project status.

## Why N64 remains on streaming

The pinned `mupen64plus_next` core was investigated with two independent real
WASM instances and the public-domain JoypadTest ROM already used by Arcade’s
emulator tests. Its pre/post loop hooks did advance exactly one native frame
per released iteration. That alone was insufficient to support synchronized
play: restoring an active game did not reproduce the requested state exactly.

The first raw-state comparison differed in unused event-queue bytes. The
official core fork’s [save-state writer](https://github.com/EmulatorJS/mupen64plus-libretro-nx/blob/4a3925d2861f17719586dffb178c1dd5339d3a68/mupen64plus-core/src/main/savestates.c)
copies an entire uninitialized 1,024-byte queue buffer, while its
[event-queue reader](https://github.com/EmulatorJS/mupen64plus-libretro-nx/blob/4a3925d2861f17719586dffb178c1dd5339d3a68/mupen64plus-core/src/device/r4300/interrupt.c)
uses only event pairs through the `0xffffffff` terminator. A separate temporary
probe normalized only that unused tail in the verified M64+SAVE v1.9 layout.

Even after that normalization, the first state observed after actual native
restoration differed at four meaningful bytes outside the queue tail, at
zero-based full-state offsets 16,785,984, 16,785,992, 16,786,252, and 16,788,288.
Later iterations diverged more broadly. The test therefore failed closed;
those differences were not hidden or excluded from checksums. The N64 probe
did not reach the proposed subsequent 360-frame coordinator test.

No N64 normalization or synchronized-play capability is included in this
release. N64 retains the existing streaming rooms. Supporting synchronized
N64 needs a reliable native state-restoration boundary or a separately tested
coordinated restart design. The upstream stable runtime’s older netplay
experiment is also insufficient: its source marks control synchronization as
broken, and the [maintainer’s stable-version clarification](https://github.com/EmulatorJS/EmulatorJS/issues/1185)
and [official FAQ](https://emulatorjs.org/docs/faq/) do not establish supported
input-synchronized netplay in EmulatorJS 4.2.3.
