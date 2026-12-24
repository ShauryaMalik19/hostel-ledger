// The UPI QR code. It only holds my UPI ID, my name and an amount.
// The app never makes, sees or checks a payment.
import { QRCode, QRErrorCorrectLevel } from '../../vendor/qrcode.js';

// The message to show when a UPI ID can't be right, or '' if it looks fine.
export function upiProblem(upiId) {
  return /^[a-z0-9._-]{2,64}@[a-z][a-z0-9]{1,63}$/i.test(upiId) ? '' : 'Enter a UPI ID, like name@bank.';
}

// The link a UPI app reads from the QR code. Its amount needs two decimals: "430.00".
export function upiLink({ upiId, name, amountPaise }) {
  const amount = `${Math.floor(amountPaise / 100)}.${String(amountPaise % 100).padStart(2, '0')}`;
  return `upi://pay?pa=${upiId}&pn=${encodeURIComponent(name)}&am=${amount}&cu=INR`;
}

// Turns text into rows of dark (true) and light (false) squares.
export function qrSquares(text) {
  const code = new QRCode(-1, QRErrorCorrectLevel.M); // -1 picks the smallest size that fits
  code.addData(text);
  code.make();
  return code.modules;
}
