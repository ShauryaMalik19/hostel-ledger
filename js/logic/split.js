// Sharing one bill between several people.
// A share is { id, amountPaise }, where id is a friend's id or ME.

export const ME = 'me';

// Splits a total into equal whole paise. When it doesn't divide evenly, the first
// people pay one paisa more: 10000 between 3 -> 3334, 3333, 3333.
export function equalShares(totalPaise, ids) {
  const base = Math.floor(totalPaise / ids.length);
  const left = totalPaise % ids.length;
  return ids.map((id, i) => ({ id, amountPaise: base + (i < left ? 1 : 0) }));
}

export const sharesTotal = (shares) => shares.reduce((sum, share) => sum + share.amountPaise, 0);

// The entries a split adds to the ledger.
// I paid: each friend owes me their share. A friend paid: I owe them my share,
// and what the others owe that friend is not my business.
export function splitEntries(paidBy, shares) {
  if (paidBy === ME) {
    return shares.filter((share) => share.id !== ME && share.amountPaise > 0)
      .map((share) => ({ friendId: share.id, type: 'i_paid', amountPaise: share.amountPaise }));
  }
  const mine = shares.find((share) => share.id === ME)?.amountPaise ?? 0;
  return mine > 0 ? [{ friendId: paidBy, type: 'they_paid', amountPaise: mine }] : [];
}
