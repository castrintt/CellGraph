---
title: "001-segmented-log-storage technical plan"
layer: "Config/Infra"
---

# 001-segmented-log-storage — Technical Plan

## Overview

Design and build a local, process-only segmented append-only log storage engine (`seglog`) in TypeScript/Node.js.

## Architecture (Planned)

- **Core primitives**: injectable clock abstraction and typed domain error hierarchy.
- **Record framing**: binary record format with length prefix and integrity checksum (CRC32).
- **Segment files**: fixed-size rollover segments named monotonically, with append and positional read operations.
- **Sparse index**: in-memory/on-disk offset index for efficient random reads within a segment.
- **Crash recovery**: startup scan validating framing/checksums and truncating partial/corrupt tails.
- **Log manager**: unified facade coordinating active segment writes, rollover, reads, and clean shutdown.

## Constraints

- No network, auth, or public HTTP endpoints.
- Zero runtime dependencies; Node.js built-ins only.
- Strict TypeScript (`strict: true`, ES2022, Node16 modules).
- All modules covered by unit tests via Vitest.

## Status

Phase: **SDD / Empty Skeleton**. No implementation code has been written yet.
