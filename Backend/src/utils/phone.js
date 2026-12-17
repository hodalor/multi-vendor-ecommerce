/** Ghana local numbers become 233XXXXXXXXX. Returns '' when the number cannot be sent. */
export function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `233${digits.slice(1)}`;
  else if (digits.length === 9) digits = `233${digits}`;
  if (digits.length < 10 || digits.length > 15) return '';
  return digits;
}

export function phoneLookup(raw) {
  const canonical = normalizePhone(raw);
  if (!canonical) return [];
  const values = [canonical];
  if (canonical.startsWith('233') && canonical.length === 12) values.push(`0${canonical.slice(3)}`);
  return values;
}
