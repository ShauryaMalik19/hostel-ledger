// Understands quick text like "ka maggi 2" or "rahul 50 auto".
//
// The friend comes first, then what you paid for, with at most one number:
//   - for a saved item, 1 to 9 means how many and 10 or more means rupees
//   - for anything else, the number is always rupees
//   - "x12" always means how many, and "₹5" or "rs 5" always means rupees
import { normalise } from './search.js';
import { parseRupees } from './money.js';
import { makeLine, makeCustomLine, MAX_QUANTITY } from './items.js';

// Keeps only the best kind of match, so "ka" finds Kabir and not Akash.
// `score` gives 0 for the best match, higher for worse and null for none.
function bestMatches(list, score) {
  const scored = list.map((one) => [score(one), one]).filter(([points]) => points !== null);
  const best = Math.min(...scored.map(([points]) => points));
  return scored.filter(([points]) => points === best).map(([, one]) => one);
}

function friendScore(friend, wanted) {
  const name = normalise(friend.name);
  const nickname = normalise(friend.nickname);
  const words = [...name.split(' '), ...nickname.split(' ')];
  const initials = name.split(' ').map((word) => [...word][0]).join('');
  if (name === wanted || nickname === wanted || words.includes(wanted)) return 0;
  const startsWord = ` ${name}`.includes(` ${wanted}`) || ` ${nickname}`.includes(` ${wanted}`);
  if (startsWord || initials === wanted.replace(/[ .]/g, '')) return 1;
  return name.includes(wanted) || nickname.includes(wanted) ? 2 : null;
}

const itemScore = (item, wanted) => (` ${normalise(item.name)}`.includes(` ${wanted}`) ? 0 : null);

// "x2" or "2x" -> how many, "₹50" or "50rs" -> rupees, "50" -> could be either.
function readNumber(word) {
  const times = /^(?:x(\d+)|(\d+)x)$/i.exec(word);
  if (times) return { kind: 'count', value: Number(times[1] ?? times[2]) };
  const [, before, digits, after] = /^(₹|rs\.?)?([\d.,]+)(rs\.?|₹)?$/i.exec(word) ?? [];
  const paise = digits === undefined ? null : parseRupees(digits);
  if (paise === null) return null;
  return { kind: before || after ? 'rupees' : 'either', value: paise };
}

// Splits "maggi 2" or "50 auto" into its words and its number, wherever the number is.
function waysToRead(words) {
  const ways = [{ words, number: null }];
  const last = readNumber(words.at(-1));
  const first = readNumber(words[0]);
  if (last) ways.push({ words: words.slice(0, -1), number: last });
  if (first && words.length > 1) ways.push({ words: words.slice(1), number: first });
  return ways;
}

function readCount(number) {
  if (!number) return 1;
  if (number.kind === 'count') return number.value;
  return number.kind === 'either' && number.value < 1000 && number.value % 100 === 0 ? number.value / 100 : null;
}

// Reads the part after the friend's name.
function readThing(words, items, itemId) {
  const ways = waysToRead(words);
  // An exact item name wins, so an item called "Coke 500" can still be typed.
  for (const { words: name, number } of ways) {
    const item = items.find((one) => normalise(one.name) === normalise(name.join(' ')));
    if (item) return lineFor(item, number);
  }

  const { words: name, number } = ways.at(-1);
  const text = name.join(' ');
  if (name.some(readNumber)) return { problem: 'Use only one number, like "maggi 2" or "50 auto".' };

  const count = readCount(number);
  if (text && count !== null) {
    const matches = bestMatches(items, (item) => itemScore(item, normalise(text)));
    const item = matches.length === 1 ? matches[0] : matches.find((one) => one.id === itemId);
    if (item) return { ...lineFor(item, number), items: matches };
    if (matches.length > 1) return { items: matches };
  }
  if (!number) return { problem: `"${text}" is not a saved item. Add a price, like "50 ${text}".` };
  if (number.kind === 'count') return { problem: text ? `"${text}" is not a saved item, so type its price.` : 'Type what you paid for.' };
  if (number.value === 0) return { problem: 'Enter an amount above zero.' };
  return { line: makeCustomLine({ name: text, pricePaise: number.value }) };
}

function lineFor(item, number) {
  const count = readCount(number);
  if (count === null) return { line: { ...makeLine(item, 1), pricePaise: number.value } };
  if (count === 0) return { problem: 'Enter a number above zero.' };
  if (count > MAX_QUANTITY) return { problem: `You can add up to ${MAX_QUANTITY} at a time.` };
  return { line: makeLine(item, count) };
}

// Returns what was understood:
//   friends, items: the possible matches (more than one means "ask which")
//   friend, line:   what will be saved, once there is no doubt
//   problem:        a message, if something is missing or unclear
// `chosen` holds the answers to "which one?".
export function readQuick(text, friends, items, chosen = {}) {
  const words = text.trim()
    .replace(/(₹|\brs\.?)\s+(?=\d)/gi, '$1')
    .replace(/(^|\s)x\s+(?=\d+(\s|$))/gi, '$1x')
    .split(/\s+/).filter(Boolean);
  const nothing = { friends: [], friend: null, items: [], line: null, problem: '' };
  if (words.length === 0) return nothing;

  // Try the longest possible name first, so "rahul verma 50" is not read as "rahul".
  let fallback = null;
  for (let length = words.length; length > 0; length -= 1) {
    const wanted = normalise(words.slice(0, length).join(' '));
    const matches = wanted ? bestMatches(friends, (friend) => friendScore(friend, wanted)) : [];
    if (matches.length === 0) continue;
    const friend = matches.length === 1 ? matches[0] : matches.find((one) => one.id === chosen.friendId) ?? null;
    const rest = words.slice(length);
    const thing = rest.length > 0 ? readThing(rest, items, chosen.itemId) : { problem: 'Now type what you paid for.' };
    const result = { ...nothing, friends: matches, friend, ...thing };
    if (!result.problem) return result;
    // A shorter name may still work, as in "dev auto" when a friend is Dev Autade.
    fallback ??= result;
  }
  return fallback ?? { ...nothing, problem: `No friend matches "${words[0]}".` };
}
