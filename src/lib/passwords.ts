// Pure helpers for one-time passwords and the first-login password change.

/** Key in the account's app_metadata (users can't edit it) that forces a password change at next sign-in. */
export const MUST_CHANGE_PASSWORD = "must_change_password";

export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // bcrypt ignores everything after 72 bytes

// No 0/O, 1/l/I: a password read out loud or copied by hand must not be ambiguous.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";

// Unbiased random index below `max` (rejects values that would skew the result).
function randomBelow(max: number) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

const pick = (set: string) => set[randomBelow(set.length)];

/** 12 characters with at least one upper-case letter, one lower-case letter and one digit. */
export function generateOneTimePassword(length = 12) {
  const all = UPPER + LOWER + DIGITS;
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Error message for a new password and its confirmation, or null when both are fine. */
export function validateNewPassword(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_LENGTH) return "Password terlalu panjang (maksimal 72 karakter).";
  if (/^\s|\s$/.test(password)) return "Password tidak boleh diawali atau diakhiri spasi.";
  if (password !== confirm) return "Konfirmasi password tidak sama.";
  return null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The cleaned-up email, or null when it isn't a plausible address. */
export function normalizeEmail(input: string) {
  const email = input.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}
