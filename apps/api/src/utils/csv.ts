/** Phone numbers may start with "+" without being read as a formula. */
const PHONE = /^\+?[\d\s().-]+$/;

function cell(value: string): string {
  // Spreadsheets run cells starting with these as formulas; visitors write this text.
  const safe = /^[=+\-@\t\r]/.test(value) && !PHONE.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Builds a CSV file that Excel opens with the right characters. */
export const toCsv = (rows: string[][]): string =>
  '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
