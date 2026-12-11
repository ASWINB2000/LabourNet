/** Shared between the browser engines and the server (no server-only imports here). */

/** Human's `faceres` descriptor length. */
export const EMBEDDING_LENGTH = 1024;
export const EMBEDDING_MODEL = "human-faceres-1024";

/**
 * Similarity at or above this counts as a match. Human treats "above 0.5" as a match, but our sanity run scored an
 * impostor pair at 0.46, so the app default adds margin (genuine pairs scored 0.87-1.0). Override with
 * FACE_MATCH_THRESHOLD and tune it with real crews in the face lab (docs/FACE_ACCURACY_TEST.md).
 */
export const DEFAULT_MATCH_THRESHOLD = 0.6;

/** Failed face attempts allowed per worker per check before the server insists on the supervisor path. */
export const MAX_FACE_ATTEMPTS = 3;

/** How long one GPS reading may be reused for a whole crew (minutes). */
export const GPS_REUSE_MINUTES = 10;

/** Check-in photos are one compressed JPEG per check. */
export const MAX_CHECK_PHOTO_BYTES = 200 * 1024;
