// Validation rules shared by the registration form (browser) and /api/signup (server).
import { getExampleNumber, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';

/** name@domain.tld — any domain (gmail.com, abv.bg, …) with a 2+ letter ending, no spaces. */
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim()) && email.trim().length <= 200;
}

/** Valid number for that country -> E.164 ("+359888123456"); otherwise null. */
export function toE164(number: string, country: string): string | null {
  if (!isSupportedCountry(country)) return null;
  const parsed = parsePhoneNumberFromString(number.trim(), country as CountryCode);
  if (!parsed?.isValid()) return null;
  // A number typed with its own +code must still belong to the chosen country.
  if (parsed.country && parsed.country !== country) return null;
  return parsed.number;
}

/** "088 812 3456" — a sample mobile number for the error message. */
export function exampleNumber(country: string): string {
  if (country === 'BG') return '0888 123 456'; // the format people in Bulgaria recognise
  if (!isSupportedCountry(country)) return '';
  return getExampleNumber(country as CountryCode, examples)?.formatNational() ?? '';
}
