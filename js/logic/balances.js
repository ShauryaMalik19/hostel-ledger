// Balances are never stored. They are always added up from the entries.
// Above zero: the friend owes me. Below zero: I owe the friend.

export const ENTRY_TYPES = {
  i_paid: { label: 'I paid for them', sign: 1 },
  they_paid: { label: 'They paid for me', sign: -1 },
  they_paid_back: { label: 'They paid me back', sign: -1 },
  i_paid_back: { label: 'I paid them back', sign: 1 },
};

// How much one entry changes the balance.
export function effectOf(entry) {
  return ENTRY_TYPES[entry.type].sign * entry.amountPaise;
}

export function balanceOf(entries) {
  return entries.reduce((sum, entry) => sum + effectOf(entry), 0);
}

// The entries of one friend that are not fully paid yet, oldest first.
// Payments always clear the oldest ones first. Empty if the friend owes me nothing.
export function unpaidEntries(entries) {
  const inOrder = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  let cleared = -balanceOf(entries.filter((entry) => effectOf(entry) < 0));
  return inOrder.filter((entry) => {
    if (effectOf(entry) < 0) return false;
    cleared -= entry.amountPaise;
    return cleared < 0;
  });
}

// Returns a Map (like a Python dict) of friendId -> balance.
export function balancesByFriend(entries) {
  const balances = new Map();
  for (const entry of entries) {
    balances.set(entry.friendId, (balances.get(entry.friendId) ?? 0) + effectOf(entry));
  }
  return balances;
}

// The two totals on the home screen.
export function totals(balances) {
  const result = { getPaise: 0, getCount: 0, owePaise: 0, oweCount: 0 };
  for (const balance of balances.values()) {
    if (balance > 0) {
      result.getPaise += balance;
      result.getCount += 1;
    } else if (balance < 0) {
      result.owePaise -= balance;
      result.oweCount += 1;
    }
  }
  return result;
}

// month looks like "2026-12".
// percent is null when I paid nothing for friends that month.
export function monthSummary(entries, month) {
  let paidPaise = 0;
  let backPaise = 0;
  for (const entry of entries) {
    if (!entry.date.startsWith(month)) continue;
    if (entry.type === 'i_paid') paidPaise += entry.amountPaise;
    if (entry.type === 'they_paid_back') backPaise += entry.amountPaise;
  }
  let percent = null;
  if (paidPaise > 0) {
    percent = Math.min(100, Math.round((backPaise / paidPaise) * 100));
    // Don't round 99.6% up to "100% back" while money is still missing.
    if (backPaise < paidPaise) percent = Math.min(99, percent);
  }
  return { paidPaise, backPaise, percent };
}
