'use client';
// Phone number with a country / dial-code selector (Bulgaria first).
import { getCountries, getCountryCallingCode, type CountryCode } from 'libphonenumber-js';
import { useMemo } from 'react';

function countryOptions() {
  const names = new Intl.DisplayNames(['bg'], { type: 'region' });
  const all = getCountries()
    .map((c) => ({ code: c, label: `${names.of(c) ?? c} (+${getCountryCallingCode(c)})` }))
    .sort((a, b) => a.label.localeCompare(b.label, 'bg'));
  const bg = all.find((c) => c.code === 'BG')!;
  return [bg, ...all.filter((c) => c.code !== 'BG')];
}

export default function PhoneField({ country, number, error, onCountry, onNumber, onBlur }: {
  country: string;
  number: string;
  error?: string;
  onCountry: (c: string) => void;
  onNumber: (n: string) => void;
  onBlur?: () => void;
}) {
  const options = useMemo(countryOptions, []);
  return (
    <div>
      <label className="lbl" htmlFor="phone">Телефон</label>
      <div className="phone-row">
        <select className="field phone-country" aria-label="Държава и код" value={country}
          onChange={(e) => onCountry(e.target.value)} onBlur={onBlur}>
          {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </select>
        <input id="phone" className="field" type="tel" autoComplete="tel-national" inputMode="tel" required
          value={number} onChange={(e) => onNumber(e.target.value)} onBlur={onBlur}
          placeholder={`+${getCountryCallingCode(country as CountryCode)} …`}
          aria-invalid={!!error} aria-describedby={error ? 'phone-error' : undefined} />
      </div>
      {error && <p id="phone-error" className="field-error" role="alert">{error}</p>}
    </div>
  );
}
