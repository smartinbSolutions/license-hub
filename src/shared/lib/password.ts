const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";
const ALL = LOWER + UPPER + DIGITS + SYMBOLS;

// Random index without modulo bias.
function randomIndex(max: number) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}

// A strong random password. Look-alike characters (0/O, 1/l/I) are left out so
// it can be read aloud or typed from a note. Always has all four character types.
export function generatePassword(length = 16) {
  for (;;) {
    let password = "";
    for (let i = 0; i < length; i++) password += ALL[randomIndex(ALL.length)];
    if (
      [LOWER, UPPER, DIGITS, SYMBOLS].every((set) => [...password].some((c) => set.includes(c)))
    ) {
      return password;
    }
  }
}
