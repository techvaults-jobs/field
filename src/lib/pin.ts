import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

export function generatePin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// A 6-digit PIN has only a million values, so hashing cost adds little; the
// 5-miss lockout is what protects it. Cost 8 keeps a 1,000-agent import fast.
export function hashPin(pin: string) {
  return bcrypt.hash(pin, 8);
}
