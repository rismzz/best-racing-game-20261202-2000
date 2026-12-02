# STATUS — best-racing-game-20261202-2000

**Game: APEX DRIFT — Turbo Circuit Racer** (original top-down circuit
racer, built fresh in this session, no library, no network requests, no
copied game code).

## What the game is
- Top-down circuit racer: you vs 5 AI rivals, 3 laps, live positions,
  lap timer + best lap, checkpoints, minimap, speedometer, boost bar.
- Skill hook — DRIFT → BOOST: hold Space through a corner and the tail
  steps out, charging the boost meter; release with a charged meter and
  the car surges (boost top speed 800 vs 620). Tucking into a rival's
  slipstream adds speed; leaving the asphalt caps top speed at 240, so
  the racing line matters.
- Two circuits: SUNSET LOOP (fast, flowing, daylight) and NEON NIGHT
  (tight, technical, floodlights + headlight cones). Race mode (6 cars)
  or time trial (solo). Countdown 3-2-1-GO, results table with best
  laps and totals.
- Anti-cutting: 3 checkpoints per lap must be crossed in order; crossing
  the line without them shows CORNER CUT — LAP NOT COUNTED and the lap
  does not count. (Found + fixed in testing: the grid sits behind the
  line, so the first crossing starts lap 1 instead of counting a lap.)
- Synthesized WebAudio engine hum pitched by speed + drift noise + SFX
  (no audio files), tyre smoke, boost sparks, screen shake, procedural
  cars/track, countdown start, results screen.
- Code split by job: config / random / track / world / particles /
  render / input / audio / scenes / main — 10 source files, ~2,300 lines.
- Performance: static circuit/grass/decor pre-rendered once per track
  to an offscreen layer (viewport-clipped blit) + pre-rendered minimap
  outline — the headless software renderer went from ~1 fps to a full
  3-lap browser race finishing inside the playtest window.

## Local test results
- **Syntax**: `node --check` on all 10 game sources + serve.ts — all PASS.
  (main.ts is TypeScript; verified by actually running it, see below.)
- **Logic test** (`/tmp/apex-logic.mjs`, world.js driven in Node with an
  autopilot): **20/20 PASS** — track length 5,739 px / 951 samples,
  checkpoints 3 gates, progress monotonic; full race reached RESULTS in
  36.0 s game time, player P1, winner YOU, laps 13.2/11.2/11.2 s,
  best lap 11.25 s, drift seen, boost charged to 61, boost fired;
  corner-cutting does NOT count a lap; off-track speed capped at 240
  after 1 s off-track; Neon Night selectable; time trial = 1 car.
- **Browser playtest** (headless Chromium via playwright-core, `node
  serve.ts` on 8081, in-page autopilot dispatching real KeyboardEvents):
  title → Enter → countdown → race → **RESULTS, P1, winner YOU,
  35.61 s, best lap 11.33 s** → R restarts (verified separately from
  both race and results phases; Enter also restarts from results).
  **0 console errors, 0 external requests.**
- **Screenshots** (4× JPEG 1280×720, real renders via `?shot=` staged
  scenes through the game's own rules): 1-start.jpg 54,512 B ·
  2-race.jpg 49,460 B · 3-drift.jpg 45,832 B · 4-results.jpg 59,464 B —
  all ≤ 256 KiB, long side 1280. Each visually inspected: title (track
  cards, mode, controls), mid-race lap 2 P2/6 with HUD (LAP 2/3, TIME
  01:14.213, SPEED 243 km/h, BOOST bar, SLIPSTREAM, minimap), drift
  (tyre smoke, DRIFTING…, boost bar full, lap 3/3), results (🏆 YOU
  WIN!, P1–P6 table with best laps + totals). No garbled/blank frames.
  One fix applied after inspection: slipstream label moved clear of
  the "km/h" readout, shots retaken.
- **main.ts**: `MAKEFUN_OUTPUT_DIR=/tmp/out-apex1 node main.ts` and
  `/tmp/out-apex2` — both OK, **byte-identical outputs**
  (deterministic). `/tmp/out-apex1` holds game/ (11 files),
  screenshots/ (4 files), dossier.json 351,666 B (< 1.5 MiB cap).

## Pre-flight
- main.ts written in 2 messages (write + revise edit) ✓
- Every game source file revised at least once after its first write ✓
- `.makefun/owner.json` with wallet `GpjYmQrta6MUx3Xbg3WiBRnXzfUpcPWJV4SnXWGQuzux` ✓
- README.md from the official template (3 live badges + `?ref=aa4mcy45` footer) ✓
- LICENSE MIT ✓ · vendor/makefun-game.ts = kit copy, byte-identical
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129) ✓
- Game makes zero network requests (verified: 0 external requests in playtest;
  favicon is a `data:` URI; all scripts are local ES modules) ✓
- kit/ NOT committed (checked with `git ls-files` before finalizing) ✓

## Repo
- URL: https://github.com/rismzz/best-racing-game-20261202-2000
- Code commit: `4813790a77782f0d5b81268b1684453ca4524e16` (the game + entry
  program; this STATUS.md is committed on top of it — the submitted
  commit is the final HEAD, which the main agent reads from the repo
  at submit time)
- About verified via `gh repo view`: PUBLIC, homepage
  https://make.fun/bounty/best-racing-game-20261202-2000, topic makefun,
  created 2026-12-02T20:55:49Z (after opening 2026-12-02T20:00:00Z),
  HEAD = remote HEAD.

## Competition facts
- Prize: $100 total (1st $20, top 50 paid). max_per_day: 10 submissions.
- Entries close: 2026-12-03T20:00:00Z (= 4 Des 2026 03:00 WIB).
- Blind round 1 cutoff: 2026-12-03T02:00:00Z (= 3 Des 2026 09:00 WIB).

## Bundle + kit check (builder, 2 Des ~21:00 WIB)
- Bundle v1: `~/workspace/makefun/bundles/best-racing-game-20261202-2000-v1.tar.gz`
  (11,588,979 bytes, sha256 `42fceb009a3d66739215ffec07edf634c6db060dde074acbb5c8f8250e467c31`)
  from a FRESH kit (downloaded 2 Des ~20:56 WIB), 5 muse-app sessions
  (builder 4547297e + parent 268a11e7 + 22d957ed + 8f3220a8 + e2b54529),
  `--parent-session` 87f320fc, `--system-prompt`
  `~/workspace/system/system_prompt.md` (uploaded), `--prompt-file`
  bounty-watch-prompt.txt (origin scheduled), `--harness muse-app
  --provider meta --model muse-spark-1.3 --effort default --mcp none`.
- Kit check with bundle v1 (`node cli/makefun.mjs check --repo . --transcripts
  bundle-v1.tar.gz`): **13 passed, 1 failed, 6 skipped, 5 checked at submission.**
  Pass: competition_open, snapshot (24 files, 355,471 bytes),
  license_osi MIT, entrypoint node22, transcripts_present (5 sessions),
  transcripts_recorded, thinking_wellformed (416 messages),
  thinking_in_window (401 timestamps), thinking_reproduces **84.9%**
  (1490/1755 authored, 33 copied), thinking_turns (138),
  thinking_revised (render.js from 5 messages, main.ts from 2),
  **transcripts_run_record PASS** (scheduled prompt, system prompt
  uploaded, instruction files collected, no MCP), thinking_own_work
  (0 lines from other entries/downloads). Skip: prerequisites,
  strategy_note, committed_secret, thinking_committed (entry not signed
  — see below), thinking_on_task, thinking_fresh (GitHub repo, no beacon).
- **FAIL — thinking_priced only** (0 usage rows attached): the shared
  `~/workspace/makefun/muse-usage.jsonl` is stale (newest row
  2026-11-19) and names none of the 5 sessions' agent_ids. A subagent's
  usage rows are written only when its run completes, so the MAIN AGENT
  must re-bundle after this turn ends: run the SELECT from the kit's
  bundle --help with these agent_ids —
  `22d957ed-19c2-48d4-9d94-74ebc1eb6245`, `268a11e7-d610-4892-9bde-cd2d2a0d4270`,
  `4547297e-a486-437a-aed8-316731c85a33` (builder, this session),
  `8f3220a8-744a-4c2f-9e0a-b392b1894ff1`,
  `e2b54529-28e2-4841-91ca-694d80f5a0f6` — write rows to a file unchanged,
  re-bundle with `--muse-usage <file>` (same flags as v1), re-check,
  then submit. Nothing needs rebuilding.
- CATATAN UNTUK AGEN UTAMA SAAT SUBMIT: hadiah bounty ini di-escrow
  on-chain, jadi submit HARUS menandatangani entry message dengan
  wallet akun (`submit --keypair` / signer yang tersimpan) — kalau
  tidak, thinking_committed gagal di sisi site. Jangan submit tanpa
  tanda tangan. Blind round 1 cutoff 2026-12-03T02:00:00Z (3 Des 09:00
  WIB) — re-bundle + submit sebelum itu.

## SIAP SUBMIT — menunggu agen utama
