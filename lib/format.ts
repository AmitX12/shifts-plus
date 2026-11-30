export const fmtMoney = (n: number) =>
  '₪' + n.toLocaleString('he-IL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const fmtHours = (h: number) => {
  const t = Math.round(h * 60);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export const pct = (mult: number) => `${Math.round(mult * 100)}%`;
