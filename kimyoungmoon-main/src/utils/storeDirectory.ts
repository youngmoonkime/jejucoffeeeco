import { APPS_SCRIPT_URLS } from './constants';

/**
 * 구글 시트 "참여매장 리스트" 탭의 매장 주소와 연락처.
 * 개인 연락처이므로 코드나 localStorage에 저장하지 않고 필요할 때 시트에서 읽어온다.
 */
const DIRECTORY_SHEET = '참여매장 리스트';
const DIRECTORY_YEAR = '2026';

export interface StoreContact {
  name: string;
  address: string;
  addressDetail: string;
  ownerPhone: string;
  managerPhone: string;
  hasLeft: boolean;
}

export function parseDirectory(rows: unknown[][]): StoreContact[] {
  const headerIndex = rows.findIndex((row) => row.some((cell) => String(cell).trim().startsWith('카페명')));
  if (headerIndex === -1) throw new Error(`'${DIRECTORY_SHEET}' 시트에서 '카페명' 제목을 찾을 수 없습니다.`);
  const header = rows[headerIndex].map((cell) => String(cell).replace(/\s/g, ''));
  const column = (title: string) => header.findIndex((cell) => cell.startsWith(title));
  const columns = {
    name: column('카페명'),
    active: column('참여여부'),
    address: column('주소'),
    detail: column('상세주소'),
    owner: column('대표자연락처'),
    manager: column('담당자연락처'),
    note: column('비고'),
  };
  const read = (row: unknown[], index: number) => {
    const text = index === -1 ? '' : String(row[index] ?? '').replace(/\s+/g, ' ').trim();
    return text === '-' ? '' : text;
  };

  return rows.slice(headerIndex + 1).filter((row) => read(row, columns.name) !== '').map((row) => ({
    name: read(row, columns.name),
    address: read(row, columns.address),
    addressDetail: read(row, columns.detail),
    ownerPhone: read(row, columns.owner),
    managerPhone: read(row, columns.manager),
    hasLeft: read(row, columns.active).toUpperCase() === 'X' || read(row, columns.note).startsWith('탈퇴'),
  }));
}

export async function fetchDirectory(): Promise<StoreContact[]> {
  const url = `${APPS_SCRIPT_URLS[DIRECTORY_YEAR]}?sheet=${encodeURIComponent(DIRECTORY_SHEET)}&year=${DIRECTORY_YEAR}&t=${Date.now()}`;
  const response = await fetch(url, { redirect: 'follow' });
  const result = await response.json();
  if (result.error || !Array.isArray(result.data)) throw new Error(result.error || '매장 목록을 읽을 수 없습니다.');
  return parseDirectory(result.data);
}

const exactKey = (name: string) => name.replace(/\s/g, '');
const looseKey = (name: string) => exactKey(name).replace(/커피|카페/g, '');

/**
 * 수거 시트의 매장명으로 연락처를 찾는다.
 * 띄어쓰기와 "커피/카페" 표기 차이만 허용한다. 다른 사람에게 전화가 연결되지 않도록 그 이상은 추측하지 않는다.
 */
export function findContact(directory: StoreContact[], storeName: string): StoreContact | undefined {
  const exact = directory.find((s) => exactKey(s.name) === exactKey(storeName));
  if (exact) return exact;
  const loose = directory.filter((s) => looseKey(s.name) === looseKey(storeName));
  return loose.length === 1 ? loose[0] : undefined;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** 지도 검색용 링크. 층수나 건물명이 섞이면 검색이 안 되므로 도로명과 건물번호까지만 쓴다. */
export function mapHref(storeName: string, address = ''): string {
  const road = address.match(/^.*?[로길]\s*\d+(?:-\d+)?(?=$|[^\d길-])/)?.[0] ?? address;
  const query = road ? (road.startsWith('제주') ? road : `제주시 ${road}`) : `제주 ${storeName}`;
  return `https://map.naver.com/p/search/${encodeURIComponent(query)}`;
}
