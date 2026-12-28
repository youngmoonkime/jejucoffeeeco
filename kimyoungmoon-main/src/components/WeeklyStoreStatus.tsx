interface WeeklyStoreStatusProps {
  weeks: {
    name: string;
    /** 0kg을 초과해 수거한 매장 수 */
    collected: number;
    /** 0kg으로 기록된 매장 수 */
    zero: number;
    /** 아직 기록이 없는 매장 수 */
    blank: number;
    /** '-'나 '연휴'처럼 제외 처리된 매장 수 */
    skipped: number;
    /** 이 주차부터 새로 참여한 매장 수 */
    added?: number;
  }[];
  selectedMonth: string;
  /** 지금 작업 중인 주차. 강조해서 보여준다. */
  selectedWeek: string;
  isDarkMode: boolean;
}

export default function WeeklyStoreStatus({ weeks, selectedMonth, selectedWeek, isDarkMode }: WeeklyStoreStatusProps) {
  if (weeks.length === 0) return null;
  const muted = isDarkMode ? 'text-gray-400' : 'text-gray-500';

  return (
    <section className="glass border p-4 md:p-8 rounded-[24px] md:rounded-[32px]">
      <h3 className={`text-lg md:text-xl font-black px-1 mb-3 md:mb-5 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
        {selectedMonth} 주차별 수거 매장
      </h3>
      <ul className="space-y-2">
        {weeks.map(({ name, collected, zero, blank, skipped, added = 0 }) => {
          const uncollected = zero + blank + skipped;
          const isSelected = name === selectedWeek;
          const details = [
            blank > 0 && `미기록 ${blank}`,
            zero > 0 && `0kg ${zero}`,
            skipped > 0 && `제외 ${skipped}`,
          ].filter(Boolean).join(' · ');
          return (
            <li
              key={name}
              className={`p-3 md:p-4 rounded-2xl border ${isSelected ? 'border-emerald-500/50 bg-emerald-500/10' : isDarkMode ? 'border-white/5 bg-white/5' : 'border-gray-100 bg-gray-50'}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className={`font-black ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  {name}{' '}
                  {added > 0 && <span className={`ml-1 px-2 py-0.5 rounded-md text-xs font-bold ${isDarkMode ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-700'}`}>신규 {added}</span>}
                </span>
                <span className="flex items-baseline gap-4 text-sm font-bold whitespace-nowrap">
                  <span className={muted}>수거 <b className={`text-xl font-black ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>{collected}</b>곳</span>
                  <span className={muted}>미수거 <b className={`text-xl font-black ${isDarkMode ? 'text-amber-400' : 'text-amber-700'}`}>{uncollected}</b>곳</span>
                </span>
              </div>
              <div className={`mt-2 h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`}>
                <div className="h-full rounded-full bg-[#059669]" style={{ width: `${(collected / ((collected + uncollected) || 1)) * 100}%` }} />
              </div>
              {details && <p className={`mt-1.5 text-xs font-medium text-right ${muted}`}>미수거 내역: {details}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
