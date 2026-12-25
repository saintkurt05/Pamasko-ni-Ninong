// Shared by the browser form and the server, so both apply the same rules.

/** Returns a number as 09XXXXXXXXX, or null when it is not a Philippine mobile number. */
export function normalizeMobile(input) {
  if (typeof input !== 'string' || !/^[\d\s().+-]+$/.test(input)) return null;
  let n = input.replace(/[\s().-]/g, '');
  if (/^\+639\d{9}$/.test(n)) n = '0' + n.slice(3);
  else if (/^639\d{9}$/.test(n)) n = '0' + n.slice(2);
  else if (/^9\d{9}$/.test(n)) n = '0' + n;
  return /^09\d{9}$/.test(n) ? n : null;
}

export const prettyMobile = (n) => `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;

export function cleanText(input, max) {
  if (typeof input !== 'string') return '';
  return input.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}

const hasLetter = (s) => /\p{L}/u.test(s);

/** Returns { values, errors }. Unknown fields are dropped. */
export function validateSubmission(body) {
  const values = {
    childName: cleanText(body?.childName, 80),
    guardianName: cleanText(body?.guardianName, 80),
    accountName: cleanText(body?.accountName, 80),
    mobile: normalizeMobile(body?.mobile ?? ''),
  };
  const errors = {};
  if (!hasLetter(values.childName)) errors.childName = 'Ilagay ang pangalan ng inaanak.';
  if (values.guardianName && !hasLetter(values.guardianName)) errors.guardianName = 'Ilagay ang pangalan ng magulang o guardian, o iwan itong blangko.';
  if (!hasLetter(values.accountName)) errors.accountName = 'Ilagay ang pangalang nakarehistro sa GCash.';
  if (!values.mobile) errors.mobile = 'Ilagay ang 11-digit na mobile number na nagsisimula sa 09.';
  return { values, errors };
}
