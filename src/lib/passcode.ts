export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 20;
export const PASSCODE_PATTERN = /^\d{4,20}$/;

export function isValidPasscode(value: string): boolean {
  return PASSCODE_PATTERN.test(value);
}

export function sanitizePasscodeInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, PASSCODE_MAX_LENGTH);
}
