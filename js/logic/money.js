// Money is always a whole number of paise. ₹40.50 is stored as 4050.
// Decimals like 40.5 can pick up tiny rounding errors, whole numbers cannot.

// Puts commas in the Indian way: 120500 -> "1,20,500"
function groupIndian(digits) {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${lastThree}`;
}

// 12050000 -> "₹1,20,500" and 4050 -> "₹40.50"
export function formatPaise(paise) {
  const size = Math.abs(paise);
  const rupees = groupIndian(String(Math.floor(size / 100)));
  const left = size % 100;
  const sign = paise < 0 ? '-' : '';
  return `${sign}₹${rupees}${left ? `.${String(left).padStart(2, '0')}` : ''}`;
}

// What the user typed -> paise. Returns null if it is not a valid amount.
export function parseRupees(text) {
  let clean = String(text).trim().replace(/^₹\s*/, '');
  if (clean.includes(',')) {
    // Accept "1,20,500" and "120,500", but not "12,5".
    if (!/^\d{1,3}(,\d{2,3})*,\d{3}(\.\d{1,2})?$/.test(clean)) return null;
    clean = clean.replaceAll(',', '');
  }
  const match = /^(\d{0,9})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] || 0) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

// The message to show when parseRupees gave no usable amount, or '' if it is fine.
export function amountProblem(paise) {
  if (paise === null) return 'Enter an amount, like 40 or 40.50.';
  return paise === 0 ? 'Enter an amount above zero.' : '';
}

// 4050 -> "40.50", for putting an amount back into a text box
export function paiseToInput(paise) {
  const left = paise % 100;
  return `${Math.floor(paise / 100)}${left ? `.${String(left).padStart(2, '0')}` : ''}`;
}
