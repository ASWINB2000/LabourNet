/** Indian mobile numbers: 10 digits starting 6-9, stored as E.164 "+91XXXXXXXXXX". */

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  let national = digits;
  if (digits.length === 12 && digits.startsWith("91")) national = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) national = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(national)) return null;
  return `+91${national}`;
}

/** "+919000000001" -> "+91 90000 00001" */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}
