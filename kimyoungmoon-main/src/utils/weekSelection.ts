/**
 * 어떤 연도/월/주차를 보여줄지 결정하는 로직.
 *
 * 시트의 날짜 범위와 실제 수거 일정이 며칠씩 어긋날 수 있으므로(예: 12/28 수거분을 4주차에 기록)
 * 달력 날짜가 아니라 "기록이 진행 중인 주차"를 기준으로 삼는다.
 */

const STORAGE_KEY = 'jeju_selectedPeriod';

export interface Period {
  year: string;
  month: string;
  week: string;
}

export interface WeekColumn {
  label: string;
  /** 수거 대상 매장별 해당 주차 셀 값. 빈 문자열은 아직 기록하지 않은 매장이다. */
  cells: string[];
}

const toDayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** 오늘 보고 있던 기간을 돌려준다. 날짜가 바뀌었으면 null을 돌려주어 진행 중인 주차를 새로 찾게 한다. */
export function loadPeriod(now = new Date()): Period | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved?.year || !saved.month || !saved.week || saved.savedOn !== toDayKey(now)) return null;
    return { year: saved.year, month: saved.month, week: saved.week };
  } catch {
    return null;
  }
}

export function savePeriod(period: Period, now = new Date()) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...period, savedOn: toDayKey(now) }));
}

const hasWeight = (cell: string) => cell !== '' && !isNaN(Number(cell));

/** 한 주차의 매장 셀을 수거/0kg/미기록/제외로 나누어 센다. 시트에서 0kg은 수거하지 않은 매장을 뜻한다. */
export function countStores(cells: string[]) {
  return {
    collected: cells.filter((c) => hasWeight(c) && Number(c) > 0).length,
    zero: cells.filter((c) => hasWeight(c) && Number(c) === 0).length,
    blank: cells.filter((c) => c === '').length,
    skipped: cells.filter((c) => c !== '' && !hasWeight(c)).length,
  };
}

/**
 * 기록이 진행 중인 주차를 찾는다.
 * 중량이 입력된 가장 마지막 주차에서 시작해, 미기록 매장이 남아 있는 첫 주차를 고른다.
 * 따라서 한 주차의 모든 매장이 기록되기 전에는 다음 주차로 넘어가지 않는다.
 */
export function findActiveWeek(weeks: WeekColumn[]): string | undefined {
  let start = 0;
  weeks.forEach((w, i) => {
    if (w.cells.some(hasWeight)) start = i;
  });
  const active = weeks.slice(start).find((w) => w.cells.some((cell) => cell === ''));
  return (active ?? weeks[start])?.label;
}
