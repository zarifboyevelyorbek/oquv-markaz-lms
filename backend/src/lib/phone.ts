export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("998")) {
    return `+${digits}`;
  }
  if (raw.startsWith("+998") && digits.length === 12) {
    return `+${digits}`;
  }
  return raw.trim();
}

export function isValidUzPhone(phone: string): boolean {
  return /^\+998\d{9}$/.test(normalizePhone(phone));
}
