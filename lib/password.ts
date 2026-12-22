import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
export function hash(password: string, salt = randomBytes(20).toString("hex")) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function verify(password: string, stored: string) {
  const check = Buffer.from(hash(password, stored.split(":")[0]));
  const target = Buffer.from(stored);
  return check.length === target.length && timingSafeEqual(check, target);
}
