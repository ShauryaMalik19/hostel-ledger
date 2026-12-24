// An entry's date is plain text like "2026-12-24", in the phone's own time zone.
// That way an entry made at 1 am never slips into the previous day or month.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

export function toDateText(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function today() {
  return toDateText(new Date());
}

export function monthName(dateText) {
  return MONTHS[Number(dateText.slice(5, 7)) - 1];
}

// "2026-12" -> "December", or "December 2025" for another year
export function monthLabel(month, todayText = today()) {
  return month.slice(0, 4) === todayText.slice(0, 4) ? monthName(month) : `${monthName(month)} ${month.slice(0, 4)}`;
}

// Whole days between two dates.
export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

// "Today", "Yesterday", "3 Dec" or "3 Dec 2025"
export function friendlyDate(dateText, todayText = today()) {
  const days = daysBetween(dateText, todayText);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const short = `${Number(dateText.slice(8, 10))} ${monthName(dateText).slice(0, 3)}`;
  return dateText.slice(0, 4) === todayText.slice(0, 4) ? short : `${short} ${dateText.slice(0, 4)}`;
}
