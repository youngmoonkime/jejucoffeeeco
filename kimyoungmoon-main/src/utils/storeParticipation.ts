/**
 * 구글 시트의 "참여일"을 기준으로 어떤 매장이 어느 주차부터 수거 대상인지 판단하는 로직.
 * 날짜는 비교하기 쉽도록 YYYYMMDD 숫자로 다룬다. (예: 2026년 12월 28일 → 20261228)
 */

const toYmd = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

const makeYmd = (year: number, month: number, day: number): number | null => {
  const d = new Date(year, month - 1, day);
  return d.getMonth() === month - 1 && d.getDate() === day ? toYmd(d) : null;
};

/**
 * 시트에 섞여 있는 참여일 표기를 해석한다: 261221, 20261228, 2026-12-28, 2026.12.28, 2025(연도만), 날짜 셀.
 * 해석할 수 없으면 null을 돌려준다.
 */
export function parseJoinDate(raw: unknown): number | null {
  const text = String(raw ?? '').trim();
  if (/^20\d{2}$/.test(text)) return Number(text) * 10000 + 101;

  // 날짜 셀은 UTC 시각으로 전달되므로 한국 시간으로 바꿔 날짜를 읽는다
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const kst = new Date(new Date(text).getTime() + 9 * 60 * 60 * 1000);
    return isNaN(kst.getTime()) ? null : makeYmd(kst.getUTCFullYear(), kst.getUTCMonth() + 1, kst.getUTCDate());
  }

  const m = text.match(/^(\d{4}|\d{2})(\d{2})(\d{2})$/) ?? text.match(/^(\d{4}|\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/);
  if (!m) return null;
  const year = Number(m[1]);
  return makeYmd(year < 100 ? 2000 + year : year, Number(m[2]), Number(m[3]));
}

const TUESDAY = 2;

/**
 * 주차별 시작일과 실제 수거일을 구한다. rangeTexts는 시트의 "(12/20~12/26)" 형식 칸이다.
 * - 범위의 끝 날짜에 오타가 있어도 안전하도록, 다음 주차가 있으면 그 시작일 전날을 범위의 끝으로 쓴다.
 * - 수거는 범위가 끝난 직후의 월·화요일에 하므로, 범위 종료일 이후 첫 화요일을 수거일로 본다.
 *   (예: 12/13~12/19 주차는 12/21 월, 12/22 화에 수거)
 */
export function getWeekSchedules(rangeTexts: string[], year: number, month: number) {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  const starts = rangeTexts.map((text) => {
    const m = text.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*~/);
    if (!m) return null;
    // 1월 첫 주차가 전년도 12월에 시작하는 경우
    const startYear = Number(m[1]) > month ? year - 1 : year;
    return new Date(startYear, Number(m[1]) - 1, Number(m[2]));
  });
  return rangeTexts.map((_, i) => {
    const next = starts[i + 1];
    const end = next ? new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1) : monthEnd;
    const collectionDay = new Date(end);
    collectionDay.setDate(end.getDate() + ((TUESDAY - end.getDay() + 7) % 7));
    return { start: toYmd(starts[i] ?? monthStart), collectionDay: toYmd(collectionDay) };
  });
}

/**
 * 매장이 해당 주차의 수거 대상인지 판단한다. 수거일까지 참여한 매장이 대상이다.
 * - 실제 수거량이 있으면 참여일과 관계없이 대상이다.
 * - 참여일이 없거나 해석할 수 없으면 매장이 누락되지 않도록 대상으로 본다.
 */
export function isParticipating(joinDate: number | null, collectionDay: number, cell: string): boolean {
  return Number(cell) > 0 || joinDate === null || joinDate <= collectionDay;
}
