export class SegmentedLogError extends Error {}
export class WriteError extends SegmentedLogError {}
export class ReadError extends SegmentedLogError {}
export class CorruptionError extends SegmentedLogError {}
export class RecoveryError extends SegmentedLogError {}