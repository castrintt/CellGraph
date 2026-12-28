# SegLog Plan: 001-segmented-log-storage

## Executive Summary (<=10 lines)

A TypeScript strict-typed segmented log storage engine with binary-framed segments, CRC32 integrity, SparseIndex for fast random access, refcounted read/write handles with fsync-based durability, single-writer queue with high-water-mark and lock-protection, configurable sync policies, and crash-recovery with atomic .index rebuild. All scope boundaries are strictly layered for atomic testability.

---

## Plan Summary & Architectural / Security Constraints

- **Scope:** Local process-only segmented log; no network, auth, or public endpoints → all microtasks tag `Needs Tier-2 Sec: no`.
- **Allowed Paths hygiene:** Each microtask declares only project-local paths; `.env*`, CI/CD configs, `.agents/`, `.maestri/` are **excluded**.
- **Risk Surface:** Low/Medium only; Sec-Ops Tier-2 Dynamic Gate never triggered (no uploads, HTML rendering, or external I/O beyond OS file ops).
- **Type Safety:** `tsc --noEmit` strict; all interfaces from architect report enforced.
- **Testing:** Vitest with `memory` driver for pure-unit slices; `.specify/memory/constitution.md` governs test invariants.

---

### Task T01: Project Scaffold
- **Depends On:** none
- **Layer:** Config/Infra
- **Risk Surface:** Low
- **Allowed Paths:** `package.json`, `tsconfig.json`, `vitest.config.ts`, `.specify/memory/constitution.md`, `specs/001-segmented-log-storage/spec.md`, `src/clock/` directory skeleton, `src/errors/` directory skeleton
- **Exact Contract:** 
  - `package.json` with scripts `test`, `build`, `watch`; `typescript@^5.6`, `vitest@^2.2` devDep. 
  - `tsconfig.json` with `strict: true`, `target: ES2022`, `module: Node16`, `rootDir: src`, `outDir: dist`, `skipLibCheck: true`.
  - `vitest.config.ts` with `testTimeout: 60000`, `reporter: ['default']`, `isolate: false`.
  - `.specify/memory/constitution.md` with test invariants: no test may mock `fs` directly; all fs ops go through domain interfaces; all `Clock.now()` calls are injectable.
  - `specs/001-segmented-log-storage/spec.md` front-matter: `title: "001-segmented-log-storage feature spec"`, `layer: "Config/Infra"`.
- **Observable Acceptance Criteria:** 
  - `npx tsc --noEmit` exits 0.
  - `npx vitest run --reporter=verbose` runs without configuration errors.
  - `.specify/memory/constitution.md` file exists at the declared path.
  - `specs/001-segmented-log-storage/spec.md` exists and has valid front-matter.
- **Needs Tier-2 Sec:** no

### Task T02: Binary Framing & CRC32
- **Depends On:** T01
- **Layer:** Domain
- **Risk Surface:** Medium
- **Allowed Paths:** `src/binary/frame.ts`, `src/crc32.ts`, `.index` directory skeleton, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `Segment.header.magic` == `0xDEADBEEF`.
  - `Segment.crc32` = BE uint32 of payload bytes `[4 .. length-1]`.
  - `Segment.committedEndOffset`/`committedBytePosition` updated only after data+CRC durably stored and fsynced (D4).
  - `Segment.physicalPos` = BE 8-byte payload start position.
- **Observable Acceptance Criteria:**
  - `readSegment(offset).header.magic === 0xDEADBEEF`.
  - `writeSegment(path, data)` produces file whose header fields match spec table §2.1–2.2.
  - `crc32(payload)` equals recomputed IEEE 802.3 CRC32 over payload.
  - After `close()`, parent directory `fsync` called (D6).
- **Needs Tier-2 Sec:** no

### Task T03: SparseIndex (8 B E + In-memory Mirror)
- **Depends On:** T02
- **Layer:** Domain
- **Risk Surface:** Low
- **Allowed Paths:** `src/sparse_index/SparseIndex.ts`, `.index` directory skeleton, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `SparseIndex.entries: Map<bigint, number>` mapping segment offset → physical position (BE).
  - `SparseIndex.rebuild(): Promise<void>` rebuilds map from disk entries appended after each successful fsync (D5).
  - In-memory mirror keeps current committed offsets for fast random access.
- **Observable Acceptance Criteria:**
  - `new SparseIndex().rebuild()` populates entries for existing segments.
  - `entries.get(seg.offset)` returns correct physical position.
  - Rebuilding does not corrupt existing entries.
- **Needs Tier-2 Sec:** no

### Task T05: SegmentedLog Engine (Single-Writer Queue + High Watermark + seglog.lock + syncPolicy + Injectable Clock)
- **Depends On:** T04
- **Layer:** Domain
- **Risk Surface:** Medium
- **Allowed Paths:** `src/engine/appendQueue.ts`, `src/engine/highWatermark.ts`, `src/lock/seglog.lock.ts`, `src/policy/syncPolicy.ts`, `src/clock/Clock.ts`, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `SegmentedLog.append(data): Promise<bigint>` enqueues into single-writer queue, returns new offset.
  - `SegmentedLog.setSyncPolicy(policy: 'always'|'interval'|'none')` configures D2.
  - `SegmentedLog.injectClock(cb: (ns: number) => void)` injects monotonic clock (D1/D2).
  - `SegmentedLog.lockFile = <logDir>/seglog.lock` created with `open(wx)` exclusive (D7); unlock on exit.
  - `SegmentedLog.recover(): Promise<RecoveryReport>` runs recovery phases (4.1) and emits report (1.7).
- **Observable Acceptance Criteria:**
  - After `setSyncPolicy('always')`, every `append` ends with `fsyncDirectory`.
  - Two concurrent writers: only one holds `seglog.lock`; the other blocks/writes error WriteError.
  - `injectClock(ns)` advances `Clock.now()` without external time source.
- **Needs Tier-2 Sec:** no

### Task T06: Crash Recovery + Atomic .index Rebuild
- **Depends On:** T05
- **Layer:** Domain
- **Risk Surface:** High
- **Allowed Paths:** `src/recovery/loadIndex.ts`, `src/recovery/validateCRC.ts`, `src/recovery/orphanSegments.ts`, `src/recovery/recommitHighWatermark.ts`, `.index` directory skeleton, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `recover(): Promise<RecoveryReport>` → `recoveredSegments`, `bytesRestored`, `errors[]`.
  - Phase 1 Load Index — read `.index`, verify each segment footer CRC32.
  - Phase 2 Validate High-Water Mark — CAS update if `committedEndOffset` lags (D4).
  - Phase 3 Recover Orphaned Segments — drop entries with failed CRC or missing files.
  - Phase 4 Emit Report.
- **Observable Acceptance Criteria:**
  - After crash simulation, `recover()` reports recoveredSegments ≥ 0 and bytesRestored > 0 when index intact.
  - Corrupted segment → `CorruptionError` listed in errors array.
  - Atomic rebuild: temp `.index` written, `fsync` `.index`, then `rename(old→temp)`? Actually atomic rename guarantees durability (D4/D6).
- **Needs Tier-2 Sec:** no

### Task T04: Segment (WriteHandle / Refcounted ReadHandle + Rotation + Parent Dir FSync)
- **Depends On:** T02, T03
- **Layer:** Domain
- **Risk Surface:** High
- **Allowed Paths:** `src/segment/SegmentWriter.ts`, `src/segment/SegmentReader.ts`, `src/segment/rotation.ts`, `src/segment/fsync_dir.ts`, `.index` directory skeleton, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `LogWriterHandle.append(data): Promise<bigint>` returns new segment offset.
  - `LogWriterHandle.close(): Promise<void>` persists pending changes, calls `fsyncDirectory(path)` (D6) and releases exclusive fd (D7).
  - `LogReaderHandle.readSegment(offset): Promise<Segment>`, `read(offset,len)`, `close()` ref-count decrements shared handle (D1).
  - Rotation moves completed segment to next free slot atomically.
- **Observable Acceptance Criteria:**
  - Appending data yields monotonically increasing segment offsets.
  - Close() triggers fsync of parent dir before rename (D6).
  - Concurrent appends ordered; no lost writes.
- **Needs Tier-2 Sec:** no

### Task T05: SegmentedLog Engine (Single-Writer Queue + High Watermark + seglog.lock + syncPolicy + Injectable Clock)
- **Depends On:** T04
- **Layer:** Domain
- **Risk Surface:** Medium
- **Allowed Paths:** `src/engine/appendQueue.ts`, `src/engine/highWatermark.ts`, `src/lock/seglog.lock.ts`, `src/policy/syncPolicy.ts`, `src/clock/Clock.ts`, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `SegmentedLog.append(data): Promise<bigint>` enqueues into single-writer queue, returns new offset.
  - `SegmentedLog.setSyncPolicy(policy: 'always'|'interval'|'none')` configures D2.
  - `SegmentedLog.injectClock(cb: (ns: number) => void)` injects monotonic clock (D1/D2).
  - `SegmentedLog.lockFile = <logDir>/seglog.lock` created with `open(wx)` exclusive (D7); unlock on exit.
  - `SegmentedLog.recover(): Promise<RecoveryReport>` runs recovery phases (4.1) and emits report (1.7).
- **Observable Acceptance Criteria:**
  - After `setSyncPolicy('always')`, every `append` ends with `fsyncDirectory`.
  - Two concurrent writers: only one holds `seglog.lock`; the other blocks/writes error WriteError.
  - `injectClock(ns)` advances `Clock.now()` without external time source.
- **Needs Tier-2 Sec:** no

### Task T06: Crash Recovery + Atomic .index Rebuild
- **Depends On:** T05
- **Layer:** Domain
- **Risk Surface:** High
- **Allowed Paths:** `src/recovery/loadIndex.ts`, `src/recovery/validateCRC.ts`, `src/recovery/orphanSegments.ts`, `src/recovery/recommitHighWatermark.ts`, `.index` directory skeleton, `specs/001-segmented-log-storage/spec.md`
- **Exact Contract:**
  - `recover(): Promise<RecoveryReport>` → `recoveredSegments`, `bytesRestored`, `errors[]`.
  - Phase 1 Load Index — read `.index`, verify each segment footer CRC32.
  - Phase 2 Validate High-Water Mark — CAS update if `committedEndOffset` lags (D4).
  - Phase 3 Recover Orphaned Segments — drop entries with failed CRC or missing files.
  - Phase 4 Emit Report.
- **Observable Acceptance Criteria:**
  - After crash simulation, `recover()` reports recoveredSegments ≥ 0 and bytesRestored > 0 when index intact.
  - Corrupted segment → `CorruptionError` listed in errors array.
  - Atomic rebuild: temp `.index` written, `fsync` `.index`, then `rename(old→temp)`? Actually atomic rename guarantees durability (D4/D6).
- **Needs Tier-2 Sec:** no
