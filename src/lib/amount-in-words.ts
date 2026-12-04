const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigits(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function threeDigits(n: number): string {
  if (n === 0) return "";
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  if (hundred && rem) return `${ONES[hundred]} Hundred ${twoDigits(rem)}`;
  if (hundred) return `${ONES[hundred]} Hundred`;
  return twoDigits(rem);
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;

  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;

  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;

  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }
  if (lakh > 0) {
    parts.push(`${twoDigits(lakh)} Lakh`);
  }
  if (thousand > 0) {
    parts.push(`${twoDigits(thousand)} Thousand`);
  }
  if (rem > 0) {
    parts.push(threeDigits(rem));
  }

  return parts.join(" ");
}

/**
 * Convert an INR amount to Indian words, e.g.
 * 9429 -> "Rupees Nine Thousand Four Hundred Twenty Nine Only"
 */
export function amountInWords(amount: number): string {
  const safe = Math.max(0, Math.round((amount + Number.EPSILON) * 100) / 100);
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  const rupeeWords = `Rupees ${integerToIndianWords(rupees)}`;
  if (paise > 0) {
    return `${rupeeWords} and ${twoDigits(paise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}
