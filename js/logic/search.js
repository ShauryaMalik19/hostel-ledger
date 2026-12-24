import { daysBetween } from './dates.js';

// Lower case, no accents, single spaces: " José  K" -> "jose k"
export function normalise(text) {
  return (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .toLowerCase().trim().replace(/\s+/g, ' ');
}

// Matches any part of the name or nickname, or the initials ("rv" for Rahul Verma).
export function matchesFriend(friend, query) {
  const wanted = normalise(query);
  if (!wanted) return true;
  const name = normalise(friend.name);
  const initials = name.split(' ').map((word) => [...word][0]).join('');
  const wantedInitials = wanted.replace(/[ .]/g, '');
  return name.includes(wanted)
    || normalise(friend.nickname).includes(wanted)
    || (wantedInitials !== '' && initials.startsWith(wantedInitials));
}

// "Kabir" for Kabir Sethi, or the full name if two friends share a first name.
export function shortName(friend, friends) {
  const first = (one) => one.name.trim().split(/\s+/)[0];
  const shared = friends.some((other) => other.id !== friend.id && normalise(first(other)) === normalise(first(friend)));
  return shared ? friend.name : first(friend);
}

// Each entry adds up to 1 point, and its points halve every 14 days.
// So friends I use often and recently get the most points.
function usagePoints(entries, todayText) {
  const points = new Map();
  for (const entry of entries) {
    const age = Math.max(0, daysBetween(entry.date, todayText));
    points.set(entry.friendId, (points.get(entry.friendId) ?? 0) + 0.5 ** (age / 14));
  }
  return points;
}

export function searchFriends(friends, entries, query, todayText) {
  const points = usagePoints(entries, todayText);
  return friends
    .filter((friend) => matchesFriend(friend, query))
    .sort((a, b) => (points.get(b.id) ?? 0) - (points.get(a.id) ?? 0)
      || a.name.localeCompare(b.name));
}
