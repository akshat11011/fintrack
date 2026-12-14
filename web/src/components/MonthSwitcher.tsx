import { monthLabel } from '../lib/format';

interface Props {
  year: number;
  month: number; // 0-11
  onChange: (year: number, month: number) => void;
}

export default function MonthSwitcher({ year, month, onChange }: Props) {
  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    onChange(d.getFullYear(), d.getMonth());
  };
  return (
    <div className="month-switcher">
      <button className="ghost" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
      <span>{monthLabel(year, month)}</span>
      <button className="ghost" onClick={() => shift(1)} aria-label="Next month">›</button>
    </div>
  );
}

export function useCurrentMonth() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}
