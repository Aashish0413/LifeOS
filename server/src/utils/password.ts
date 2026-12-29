import bcrypt from 'bcryptjs';

export const BCRYPT_COST = 12;

export const PASSWORD_RULES_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const DUMMY_PASSWORD_HASH =
  '$2a$12$LwFMNU3fuHXk4WlylXs/SebpdkX.qc6iAKcFrc4JiaOJbDMxl3OTK';
