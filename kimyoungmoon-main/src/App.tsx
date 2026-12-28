// Jeju Coffee eCommerce Logistics Dashboard - Cloudflare Build Trigger
import { useState, useEffect, useCallback, useRef } from 'react';
import { Sun, Moon, RefreshCw, CloudRain, Cloud, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import NextDestination from './components/NextDestination';
import RightColumn from './components/RightColumn';
import DataInputView from './components/DataInputView';
import AnalysisView from './components/AnalysisView';
import LogisticsView from './components/LogisticsView';
import StoresView from './components/StoresView';
import AIInsightsView from './components/AIInsightsView';
import { APPS_SCRIPT_URLS, JEJU_COORDS } from './utils/constants';
import { NAV_ITEMS } from './utils/navItems';
import { fetchDirectory, findContact, type StoreContact } from './utils/storeDirectory';
import { countStores, findActiveWeek, loadPeriod, savePeriod } from './utils/weekSelection';
import { getWeekSchedules, isParticipating, parseJoinDate } from './utils/storeParticipation';

import { supabase } from './utils/supabase';

/**
 * 구글 시트에서 가져온 시간 데이터 문자열을 iOS Safari 및 기타 브라우저에서
 * 안전하게 KST(한국 표준시) 기준으로 HH:MM 형식으로 변환합니다.
 * 
 * @param timeStr 원본 시간 문자열 (예: "1899-12-30T03:03:00.000Z", "12:03:00", "기록됨" 등)
 * @returns 포맷팅된 시간 문자열 (HH:MM)
 */
function formatTimeSafely(timeStr: string): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  
  if (trimmed === '기록됨' || trimmed === '제외됨' || trimmed === '-') {
    return trimmed;
  }

  // 1. 단순 HH:MM 또는 HH:MM:SS 형식 확인 (예: "12:03", "12:03:00")
  const simpleTimeRegex = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
  const simpleMatch = trimmed.match(simpleTimeRegex);
  if (simpleMatch) {
    const hh = simpleMatch[1].padStart(2, '0');
    const mm = simpleMatch[2];
    return `${hh}:${mm}`;
  }

  // 2. ISO Date 형식인 경우 (예: "1899-12-30T03:03:00.000Z")
  // 타임존 지시자(Z 또는 +00:00)가 있으면 KST(UTC+9)를 반영해 보정함
  if (trimmed.includes('T') && (trimmed.endsWith('Z') || trimmed.includes('+00:00'))) {
    try {
      const date = new Date(trimmed);
      if (!isNaN(date.getTime())) {
        const kstDate = new Date(date.getTime() + (9 * 60 * 60 * 1000));
        const hh = String(kstDate.getUTCHours()).padStart(2, '0');
        const mm = String(kstDate.getUTCMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      }
    } catch (e) {
      console.error("Time ISO parsing error:", e);
    }
  }

  // 3. 로컬 날짜 시간 문자열 형식인 경우 (예: "Sat Dec 30 1899 12:03:00 GMT+0900 (KST)")
  // iOS에서 괄호와 타임존 때문에 new Date 파싱이 안 되는 문제 대응을 위해 정규식으로 시간 부분을 강제 추출
  const timeInStringRegex = /(\d{1,2}):(\d{2}):(\d{2})/;
  const match = trimmed.match(timeInStringRegex);
  if (match) {
    const hh = match[1].padStart(2, '0');
    const mm = match[2];
    return `${hh}:${mm}`;
  }
  
  const shortTimeInStringRegex = /(\d{1,2}):(\d{2})/;
  const shortMatch = trimmed.match(shortTimeInStringRegex);
  if (shortMatch) {
    const hh = shortMatch[1].padStart(2, '0');
    const mm = shortMatch[2];
    return `${hh}:${mm}`;
  }

  // 4. 최후의 수단으로 괄호 제거 후 new Date 파싱 시도
  let cleanStr = trimmed.replace(/\s*\([^)]*\)$/, '');
  try {
    const date = new Date(cleanStr);
    if (!isNaN(date.getTime())) {
      const hh = String(date.getHours()).padStart(2, '0');
      const mm = String(date.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
  } catch (e) {
    console.error("Time fallback parsing error:", e);
  }

  return trimmed;
}

/**
 * 구글 시트에서 가져온 날짜 데이터 문자열을 iOS Safari 및 기타 브라우저에서
 * 안전하게 KST(한국 표준시) 기준으로 YYYY-MM-DD 형식으로 변환합니다.
 * 
 * @param dateStr 원본 날짜 문자열 (예: "2026-06-08T15:00:00.000Z", "2026.06.08", "1주차" 등)
 * @returns 포맷팅된 날짜 문자열 (YYYY-MM-DD)
 */
function formatDateSafely(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  
  // 1. 이미 YYYY-MM-DD 형식인 경우
  const simpleDateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
  if (simpleDateRegex.test(trimmed)) {
    return trimmed;
  }

  // 2. YYYY/MM/DD 또는 YYYY.MM.DD 형식인 경우 YYYY-MM-DD로 변환
  const alternativeDateRegex = /^(\d{4})[./](\d{2})[./](\d{2})$/;
  const altMatch = trimmed.match(alternativeDateRegex);
  if (altMatch) {
    return `${altMatch[1]}-${altMatch[2]}-${altMatch[3]}`;
  }

  // 3. "1주차" 등 시트에서 특정 텍스트로 바로 들어온 경우 그대로 반환
  if (trimmed.includes('주차')) {
    return trimmed;
  }

  // 4. ISO Date 및 로컬 Date 문자열 파싱
  let cleanStr = trimmed.replace(/\s*\([^)]*\)$/, '');
  
  try {
    const date = new Date(cleanStr);
    if (!isNaN(date.getTime())) {
      const kstDate = new Date(date.getTime() + (9 * 60 * 60 * 1000));
      const y = kstDate.getUTCFullYear();
      const m = String(kstDate.getUTCMonth() + 1).padStart(2, '0');
      const d = String(kstDate.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  } catch (e) {
    console.error("Date parsing error:", e);
  }

  return trimmed;
}

// Helper to parse sheet data (Legacy - kept for fallback or reference)
const parseSheetData = (result: any, currentRequestMonth: string) => {
  // ... (기존 로직 유지하되 사용 안 함)
  return { locations: [], weeklyTotals: [], logs: [], monthsFromSheet: [], resolvedMonth: '' };
};

export default function App() {
  const [activeTab, setActiveTab] = useState(() => {
    // 삭제된 메뉴가 저장되어 있으면 빈 화면이 되므로 첫 화면으로 보냄
    const savedTab = localStorage.getItem('jejueco_activeTab');
    return NAV_ITEMS.some(item => item.id === savedTab) ? savedTab! : 'home';
  });

  useEffect(() => {
    localStorage.setItem('jejueco_activeTab', activeTab);
  }, [activeTab]);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('jeju_darkMode');
    return savedTheme !== 'false';
  });

  useEffect(() => {
    localStorage.setItem('jeju_darkMode', isDarkMode.toString());
  }, [isDarkMode]);
  
  // 현재 날짜 기준 초기값 설정 (시스템 시간)
  const now = new Date();
  const currentYear = now.getFullYear().toString();
  const currentMonth = (now.getMonth() + 1) + '월';

  // Home View State
  // 오늘 보고 있던 연/월/주차가 있으면 새로고침 후에도 그대로 이어서 작성
  const [savedPeriod] = useState(() => loadPeriod());
  const [selectedYear, setSelectedYear] = useState(savedPeriod?.year ?? currentYear);
  const [selectedMonth, setSelectedMonth] = useState(savedPeriod?.month ?? currentMonth); 
  const [selectedWeek, setSelectedWeek] = useState(savedPeriod?.week ?? '1주차');
  // 현재 불러온 달에서 기록이 진행 중인 주차
  const [activeWeek, setActiveWeek] = useState<string | null>(null);
  const availableYears = ['2025', '2026'];
  const availableMonths = selectedYear === '2025' 
    ? ['4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월']
    : ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const [availableWeeks, setAvailableWeeks] = useState<string[]>(['1주차', '2주차', '3주차', '4주차', '5주차']);
  const [locations, setLocations] = useState<any[]>([]);
  const [weeklyTotals, setWeeklyTotals] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [targetStore, setTargetStore] = useState("");
  const [weather, setWeather] = useState({ temp: '--', condition: '로딩중', humidity: '--', windSpeed: '--', rain: '0' });
  const [forecast, setForecast] = useState<any[]>([]);
  const [isInputModalOpen, setIsInputModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [editingRecord, setEditingRecord] = useState<any>(null);
  // true면 다음 동기화 때 진행 중인 주차를 자동으로 선택한다
  const autoSelectWeek = useRef(savedPeriod === null);
  const loadedPeriodKey = useRef('');
  const latestRequestId = useRef(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const submissionsRef = useRef<{[key: string]: {date: string, time: string}}>(
    JSON.parse(localStorage.getItem('recentSubmissions') || '{}')
  );

  // 2.1 날씨 데이터 페칭 (OpenWeatherMap 적용)
  const fetchWeather = async () => {
    try {
      const API_KEY = "47ddd74a02e783d6951c2727cb2f7c52";
      const lat = 33.489;
      const lon = 126.498;
      
      // 현재 날씨
      const weatherRes = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
      const weatherData = await weatherRes.json();
      
      const temp = Math.round(weatherData.main.temp).toString();
      const humidity = weatherData.main.humidity.toString();
      const windSpeed = weatherData.wind.speed.toFixed(1);
      const rain = (weatherData.rain?.['1h'] || weatherData.snow?.['1h'] || 0).toString();
      const mainCondition = weatherData.weather[0].main.toLowerCase();
      
      let condition = "맑음";
      if (mainCondition.includes('cloud')) condition = "구름";
      else if (mainCondition.includes('rain') || mainCondition.includes('drizzle') || mainCondition.includes('snow') || mainCondition.includes('thunderstorm')) condition = "비/눈";
      
      setWeather({ temp, condition, humidity, windSpeed, rain });

      // 시간대별 예보 (1시간 단위 제공을 위해 Open-Meteo 사용)
      const forecastRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,weathercode&forecast_days=1&timezone=auto`);
      const forecastData = await forecastRes.json();
      
      const currentHour = new Date().getHours();
      const hourly = [];
      
      for (let i = 0; i < 5; i++) {
        const targetIdx = currentHour + i;
        if (forecastData.hourly.time[targetIdx]) {
          const temp = Math.round(forecastData.hourly.temperature_2m[targetIdx]);
          const code = forecastData.hourly.weathercode[targetIdx];
          
          let cond = "맑음";
          if (code > 0 && code < 4) cond = "구름";
          else if (code >= 51) cond = "비/눈";
          
          hourly.push({
            time: `${targetIdx % 24}시`,
            temp: temp,
            condition: cond
          });
        }
      }
      
      setForecast(hourly);
    } catch (e) { 
      console.error("날씨 정보 불러오기 실패", e); 
    }
  };

  useEffect(() => { fetchWeather(); }, []);

  // 매장 주소/연락처 (구글 시트 '참여매장 리스트')
  const [storeContacts, setStoreContacts] = useState<StoreContact[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const loadContacts = useCallback(async () => {
    setIsLoadingContacts(true);
    setContactsError(null);
    try {
      setStoreContacts(await fetchDirectory());
    } catch (e: any) {
      console.error('매장 목록 불러오기 실패', e);
      setContactsError(e.message);
    } finally {
      setIsLoadingContacts(false);
    }
  }, []);

  useEffect(() => { loadContacts(); }, [loadContacts]);

  // 성공 모달이 열리면 카운트다운 타이머 구동
  useEffect(() => {
    if (isSuccessModalOpen) {
      setCountdown(3);
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setIsSuccessModalOpen(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isSuccessModalOpen]);

  // 2.2 Google Sheet 데이터 동기화 (Supabase 제거)
  const syncWithSupabase = useCallback(async (targetYear = selectedYear, targetMonth = selectedMonth, targetWeek = selectedWeek) => {
    const requestId = ++latestRequestId.current;
    const isStale = () => requestId !== latestRequestId.current;
    // 실제로 표시할 주차를 확정하고, 새로고침해도 유지되도록 저장
    const commitWeek = (week: string) => {
      autoSelectWeek.current = false;
      loadedPeriodKey.current = `${targetYear}|${targetMonth}|${week}`;
      setSelectedWeek(week);
      savePeriod({ year: targetYear, month: targetMonth, week });
      setHasLoaded(true);
    };

    setIsSyncing(true);
    setErrorMessage(null);
    try {
      const timestamp = new Date().getTime();
      const urlBase = APPS_SCRIPT_URLS[targetYear];
      
      if (!urlBase) {
        throw new Error(`${targetYear}년 데이터 주소가 설정되지 않았습니다.`);
      }

      const sheetName = targetMonth;
      const monthNum = parseInt(targetMonth.replace(/[^0-9]/g, ''), 10);

      // 2025년은 통합 Apps Script의 신규 collections API(year=2025)로 조회하여
      // 2026년 활성 시트와 섞이지 않도록 연도별 분리 연동
      if (targetYear === '2025') {
        const apiUrl = `${urlBase}?action=collections&year=${encodeURIComponent(targetYear)}&month=${encodeURIComponent(String(monthNum))}&t=${timestamp}`;
        const response = await fetch(apiUrl, { redirect: 'follow' });
        const result = await response.json();
        if (isStale()) return;

        if (!result.ok || !result.data) {
          const errMsg = result.error?.message || result.error || '2025년 데이터를 불러오지 못했습니다.';
          throw new Error(`${errMsg} (요청: ${targetYear}년 ${sheetName})`);
        }

        const stores: any[] = result.data.stores || [];
        // 5주차 데이터가 하나라도 있으면 5주차까지, 아니면 4주차까지 표시
        const hasWeek5 = stores.some((s) => Array.isArray(s.weeklyKg) && Number(s.weeklyKg[4] || 0) > 0);
        const weekCount = hasWeek5 ? 5 : 4;
        const dynamicWeeks = Array.from({ length: weekCount }, (_, i) => `${i + 1}주차`);

        setAvailableWeeks(dynamicWeeks);
        const effectiveWeek = dynamicWeeks.includes(targetWeek) ? targetWeek : dynamicWeeks[0];

        const parsedLocations = stores.map((store) => {
          const locName = String(store.storeName || '').trim();
          const lat = JEJU_COORDS[locName]?.lat || JEJU_COORDS["기본"].lat;
          const lng = JEJU_COORDS[locName]?.lng || JEJU_COORDS["기본"].lng;
          const weeks: number[] = Array.from({ length: weekCount }, (_, i) => Number(store.weeklyKg?.[i] || 0));

          const combinedHistory = dynamicWeeks.map((label, idx) => ({
            name: label,
            weight: weeks[idx] || 0,
          }));
          const targetIdx = dynamicWeeks.indexOf(effectiveWeek);
          const historyToShow = targetIdx !== -1
            ? combinedHistory.slice(Math.max(0, targetIdx - 4), targetIdx)
            : [];
          const lastWeekWeight = historyToShow.length > 0 ? historyToShow[historyToShow.length - 1].weight : 0;

          // 시트 총계 셀(row[8]) 수식 누락과 무관하게 주차별 합산으로 정확히 계산
          const totalWeight = weeks.reduce((sum, w) => sum + w, 0);
          const currentWeight = targetIdx !== -1 ? (weeks[targetIdx] || 0) : 0;
          const status = currentWeight > 0 ? 'done' : 'pending';

          return {
            id: Number(store.no) || 0,
            name: locName,
            lat,
            lng,
            total: totalWeight,
            currentWeight,
            isParticipating: true,
            status,
            note: store.note ? String(store.note) : '',
            category: locName === '다원목장' ? '목장 데이터' : '커피박 수거',
            mixture: '',
            temp: '',
            workingTime: '',
            depth: '',
            humidity: '',
            history: historyToShow.length > 0 ? historyToShow : [{ name: '데이터 없음', weight: 0 }, { name: '데이터 없음', weight: 0 }],
            lastWeekWeight,
            joinDate: store.joinedAt ? String(store.joinedAt) : '',
            leaveDate: store.leftAt ? String(store.leftAt) : '',
          };
        });

        const tempLogs: any[] = [];
        stores.forEach((store) => {
          const locId = Number(store.no) || 0;
          const locName = String(store.storeName || '').trim();
          if (locName === '다원목장') return;
          dynamicWeeks.forEach((label, idx) => {
            const w = Number(store.weeklyKg?.[idx] || 0);
            if (w > 0) {
              tempLogs.push({
                id: `${locId}-${label}`,
                seq: locId,
                storeName: locName,
                date: label,
                time: '기록됨',
                weight: w,
                isSkipped: false,
                weekLabel: label,
                memo: store.note ? String(store.note) : '',
                category: '커피박 수거',
                mixture: '',
                temp: '',
                workingTime: '',
                depth: '',
                humidity: '',
              });
            }
          });
        });

        parsedLocations.sort((a: any, b: any) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return a.id - b.id;
        });

        let foundNext = false;
        const locationsWithNext = parsedLocations.map((loc: any) => {
          if (loc.category !== '목장 데이터' && loc.status === 'pending' && !foundNext) {
            foundNext = true;
            return { ...loc, isNext: true };
          }
          return { ...loc, isNext: false };
        });

        const tempWeeklyTotals = dynamicWeeks.map((label, idx) => ({
          name: label,
          weight: stores.reduce((sum, s) => {
            if (String(s.storeName || '').trim() === '다원목장') return sum;
            return sum + Number(s.weeklyKg?.[idx] || 0);
          }, 0),
          ...countStores(stores
            .filter((s) => String(s.storeName || '').trim() !== '다원목장')
            .map((s) => String(s.weeklyKg?.[idx] ?? '').trim())),
        }));

        setLocations(locationsWithNext);
        setLogs(tempLogs);
        setWeeklyTotals(tempWeeklyTotals);
        setLastSyncTime(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
        setActiveWeek(null);
        commitWeek(effectiveWeek);
        return;
      }

      const url = `${urlBase}?sheet=${encodeURIComponent(sheetName)}&year=${encodeURIComponent(targetYear)}&t=${timestamp}`;
      const response = await fetch(url, { redirect: 'follow' });
      const result = await response.json();
      if (isStale()) return;

      if (result.error) {
        throw new Error(`${result.error} (요청한 시트: '${sheetName}') - 시트 하단의 탭 이름과 정확히 일치하는지 확인해주세요.`);
      }

      const { data } = result;
      const fetchedLogs = result.logs || [];
      const headerRow = data.find((row: any[]) => row.includes('매장명'));
      if (!headerRow) throw new Error("시트 양식 에러");

      const nameColIndex = headerRow.indexOf('매장명');
      const timeColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('시간') || s.includes('시각') || s.includes('time') || s.includes('시분') || s.includes('기록시') || s.includes('등록시') || s.includes('작성시') || s.includes('수거시');
      });
      const dateColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('날짜') || s.includes('일자') || s.includes('일시') || s.includes('date') || s.includes('기록일') || s.includes('등록일') || s.includes('작성일') || s.includes('수거일') || s.includes('timestamp') || s.includes('created');
      });
      const weekColIndices = headerRow.reduce((acc: {label: string, idx: number}[], cell: any, idx: number) => {
        if (String(cell).includes('주차')) {
          acc.push({ label: String(cell).split('(')[0].trim(), idx });
        }
        return acc;
      }, []);

      const memoColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('비고') || s.includes('메모') || s.includes('특이사항') || s.includes('note') || s.includes('memo');
      });
      const joinDateColIndex = headerRow.findIndex((cell: any) => String(cell).trim() === '참여일');
      const leaveDateColIndex = headerRow.findIndex((cell: any) => String(cell).trim() === '탈퇴일');
      
      const categoryColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('카테고리') || s.includes('구분') || s.includes('category');
      });

      const mixtureColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('진행내용') || s.includes('혼합');
      });
      const tempColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('심도온도') || s.includes('온도'); // 우선 심도온도가 있으면 찾고, 아니면 일반 온도
      });
      const workingTimeColIndex = headerRow.findIndex((cell: any) => {
        const s = String(cell).toLowerCase().replace(/\s/g, '');
        return s.includes('외부온도') || s.includes('작업시간') || s.includes('소요시간');
      });
      const depthColIndex = headerRow.findIndex((cell: any) => String(cell).includes('심도') || String(cell).includes('높이'));
      const humidityColIndex = headerRow.findIndex((cell: any) => String(cell).includes('외부습도') || String(cell).includes('습도'));

      const validRows = data.filter((row: any[]) => row[0] && !isNaN(Number(row[0])) && row[nameColIndex] && !String(row[nameColIndex]).includes('총계'));

      // 병합된 셀(연휴 등) 채우기
      weekColIndices.forEach(({ idx }) => {
        let currentMergeValue = '';
        for (let i = 0; i < validRows.length; i++) {
          const val = validRows[i][idx];
          const strVal = (val !== undefined && val !== null) ? String(val).trim() : '';
          if (strVal !== '' && isNaN(Number(strVal)) && strVal !== '-') {
            currentMergeValue = strVal;
          } else if (strVal === '' && currentMergeValue !== '') {
            validRows[i][idx] = currentMergeValue;
          } else if (strVal !== '') {
            currentMergeValue = '';
          }
        }
      });

      // 화면에 표시할 주차 결정
      const isRanchRow = (row: any[]) => {
        const category = categoryColIndex !== -1 ? String(row[categoryColIndex] ?? '').replace(/\s/g, '') : '';
        return String(row[nameColIndex]).trim() === '다원목장' || category === '제주우유까대기' || category === '목장데이터';
      };
      const cafeRows = validRows.filter((row: any[]) => !isRanchRow(row));
      const cellAt = (row: any[], idx: number) => String(row[idx] ?? '').trim();

      // 참여일 기준으로 주차별 수거 대상 매장 결정
      const rangeRow = data[data.indexOf(headerRow) + 1] ?? [];
      const weekSchedules = getWeekSchedules(
        weekColIndices.map(({ idx }: { idx: number }) => String(rangeRow[idx] ?? '')), Number(targetYear), monthNum);
      const participatesInWeek = (row: any[], weekIndex: number) => {
        if (weekIndex < 0) return true;
        const joinDate = joinDateColIndex !== -1 ? parseJoinDate(row[joinDateColIndex]) : null;
        return isParticipating(joinDate, weekSchedules[weekIndex].collectionDay, cellAt(row, weekColIndices[weekIndex].idx));
      };
      const weekInProgress = findActiveWeek(weekColIndices.map(({ label, idx }: { label: string, idx: number }, weekIndex: number) => ({
        label,
        cells: cafeRows.filter((row: any[]) => participatesInWeek(row, weekIndex)).map((row: any[]) => cellAt(row, idx)),
      })));
      const isWeekInSheet = weekColIndices.some(({ label }: { label: string }) => label === targetWeek);
      const effectiveWeek = (autoSelectWeek.current || !isWeekInSheet) ? (weekInProgress ?? targetWeek) : targetWeek;

      const effectiveWeekIndex = weekColIndices.findIndex(({ label }: { label: string }) => label === effectiveWeek);

      const getHistoryForMonth = (headerRow: any[], rows: any[], targetLocName: string) => {
        const hNameColIdx = headerRow.indexOf('매장명');
        const hWeekColIndices = headerRow.reduce((acc: {label: string, idx: number}[], cell: any, idx: number) => {
          if (String(cell).includes('주차')) {
            acc.push({ label: String(cell).split('(')[0].trim(), idx });
          }
          return acc;
        }, []);
        
        const row = rows.find(r => String(r[hNameColIdx]).trim() === targetLocName);
        if (!row) return [];

        return hWeekColIndices.map(({label, idx}) => {
          const weightVal = row[idx];
          const numVal = parseFloat(String(weightVal || '').trim());
          return { name: label, weight: isNaN(numVal) ? 0 : numVal };
        });
      };

      const parsedLocations = validRows.map((row: any[]) => {
        const locId = parseInt(row[0]);
        const locName = String(row[nameColIndex]).trim();
        const lat = JEJU_COORDS[locName]?.lat || JEJU_COORDS["기본"].lat;
        const lng = JEJU_COORDS[locName]?.lng || JEJU_COORDS["기본"].lng;

        // history calculation
        let combinedHistory: { name: string, weight: number }[] = [];
        
        // 이전 달 데이터는 합치지 않음 (해당 달 데이터만 표시해달라는 요청 반영)
        // if (prevMonthResult && prevMonthResult.data) {
        //   const prevRows = prevMonthResult.data.slice(1);
        //   const prevHeader = prevMonthResult.data[0];
        //   const prevHist = getHistoryForMonth(prevHeader, prevRows, locName);
        //   combinedHistory = prevHist;
        // }

        // Add current month history
        weekColIndices.forEach(({label, idx}) => {
          const weightVal = row[idx];
          const numVal = parseFloat(String(weightVal || '').trim());
          combinedHistory.push({ name: label, weight: isNaN(numVal) ? 0 : numVal });
        });

        // Current status/weight based on targetWeek
        // Use findLastIndex or search backwards because same week labels ("1주차") can exist in prevMonthResult
        const targetCombinedIdx = combinedHistory.map(h => h.name).lastIndexOf(effectiveWeek);
        // Show last 4 weeks trend ending before current target week
        const historyToShow = targetCombinedIdx !== -1 
          ? combinedHistory.slice(Math.max(0, targetCombinedIdx - 4), targetCombinedIdx)
          : [];
        
        let lastWeekWeight = 0;
        if (historyToShow.length > 0) {
          lastWeekWeight = historyToShow[historyToShow.length - 1].weight;
        }

        let totalWeight = 0;
        let currentWeight = 0;
        let status = 'pending';
        let note = '';

        weekColIndices.forEach(({label, idx}) => {
          const val = row[idx];
          const strVal = (val !== undefined && val !== null) ? String(val).trim() : '';
          const numVal = parseFloat(strVal);

          if (strVal !== "") {
            if (strVal === '-' || (isNaN(Number(strVal)) && strVal !== '')) {
              if (label === effectiveWeek) {
                status = 'skipped';
                note = strVal;
              }
            } else if (!isNaN(numVal)) {
              totalWeight += numVal;
              if (label === effectiveWeek) {
                currentWeight = numVal;
                status = 'done';
                // 해당 주차에만 메모를 표시 (다른 주차로 메모 누수 방지)
                if (note === '' && memoColIndex !== -1 && row[memoColIndex] !== undefined && row[memoColIndex] !== null) {
                  note = String(row[memoColIndex]);
                }
              }
            }
          }
        });

        // 대기중(pending) 매장도 비고 컬럼 값을 표시
        if (note === '' && memoColIndex !== -1 && row[memoColIndex] != null && String(row[memoColIndex]).trim() !== '') {
          note = String(row[memoColIndex]).trim();
        }

        return {
          id: locId,
          name: locName,
          lat,
          lng,
          total: totalWeight,
          currentWeight: currentWeight,
          isParticipating: participatesInWeek(row, effectiveWeekIndex),
          status,
          note: note,
          category: (() => {
            // 1. storeName 기반 우선 판별 (시트에 카테고리 컬럼이 없는 경우 대비)
            if (locName === '다원목장') return '목장 데이터';
            // 2. 카테고리 컬럼이 있으면 해당 컬럼 값으로 판별
            const cat = categoryColIndex !== -1 && row[categoryColIndex] !== undefined && row[categoryColIndex] !== null ? String(row[categoryColIndex]).trim().replace(/\s/g, '') : '';
            if (cat === '제주우유까대기' || cat === '목장데이터') return '목장 데이터';
            return '커피박 수거';
          })(),
          mixture: mixtureColIndex !== -1 && row[mixtureColIndex] !== undefined && row[mixtureColIndex] !== null ? String(row[mixtureColIndex]) : '',
          temp: tempColIndex !== -1 && row[tempColIndex] !== undefined && row[tempColIndex] !== null ? String(row[tempColIndex]) : '',
          workingTime: workingTimeColIndex !== -1 && row[workingTimeColIndex] !== undefined && row[workingTimeColIndex] !== null ? String(row[workingTimeColIndex]) : '',
          depth: depthColIndex !== -1 && row[depthColIndex] !== undefined && row[depthColIndex] !== null ? String(row[depthColIndex]) : '',
          humidity: humidityColIndex !== -1 && row[humidityColIndex] !== undefined && row[humidityColIndex] !== null ? String(row[humidityColIndex]) : '',
          history: historyToShow.length > 0 ? historyToShow : [{name: '데이터 없음', weight: 0}, {name: '데이터 없음', weight: 0}],
          lastWeekWeight,
          joinDate: joinDateColIndex !== -1 && row[joinDateColIndex] != null ? String(row[joinDateColIndex]).trim() : '',
          leaveDate: leaveDateColIndex !== -1 && row[leaveDateColIndex] != null ? String(row[leaveDateColIndex]).trim() : ''
        };
      });



      // 로그 데이터 가공 (전체 주차)
      const tempLogs: any[] = [];
      validRows.forEach((row: any[]) => {
        const locId = parseInt(row[0]);
        const locName = String(row[nameColIndex]).trim();
        // 첫번째 패스: 해당 행의 주차별 항목 수집
        const rowEntries: any[] = [];
        let lastFilledWeekIdx = -1;

        weekColIndices.forEach(({label, idx}, weekIdx) => {
          const weightVal = row[idx];
          const strVal = weightVal !== undefined && weightVal !== null ? String(weightVal).trim() : '';
          
          if (strVal !== "") {
            const weekTimeIndex = headerRow.findIndex((cell: any) => String(cell).includes(label) && (String(cell).includes('시간') || String(cell).includes('시각')));
            const weekDateIndex = headerRow.findIndex((cell: any) => String(cell).includes(label) && (String(cell).includes('날짜') || String(cell).includes('일자')));

            const matchedLog = fetchedLogs.find((l: any) => 
              String(l.연도) === targetYear &&
              String(l.월) === targetMonth &&
              String(l.주차) === label &&
              String(l.매장명).trim() === locName
            );

            const rawTime = matchedLog && matchedLog.시간 ? String(matchedLog.시간) :
                            (weekTimeIndex !== -1 && row[weekTimeIndex] ? String(row[weekTimeIndex]) : 
                             (timeColIndex !== -1 && row[timeColIndex] ? String(row[timeColIndex]) : 
                              (submissionsRef.current[`${locName}-${label}`]?.time || '기록됨')));
            const actualTime = formatTimeSafely(rawTime);

            const rawDate = matchedLog && matchedLog.날짜 ? String(matchedLog.날짜) :
                            (weekDateIndex !== -1 && row[weekDateIndex] ? String(row[weekDateIndex]) : 
                             (dateColIndex !== -1 && row[dateColIndex] ? String(row[dateColIndex]) : 
                              (submissionsRef.current[`${locName}-${label}`]?.date || label)));
            const actualDate = formatDateSafely(rawDate);

            const rawCategory = categoryColIndex !== -1 && row[categoryColIndex] !== undefined && row[categoryColIndex] !== null ? String(row[categoryColIndex]).trim().replace(/\s/g, '') : '';
            const isRanchData = locName === '다원목장' || rawCategory === '제주우유까대기' || rawCategory === '목장데이터';

            if (strVal === '-' || (isNaN(Number(strVal)) && strVal !== '')) {
              rowEntries.push({
                id: `${locId}-${label}`,
                seq: locId,
                storeName: locName,
                date: actualDate,
                time: actualTime === '기록됨' ? '제외됨' : actualTime,
                weight: strVal,
                isSkipped: true,
                weekLabel: label,
                category: isRanchData ? '목장 데이터' : '커피박 수거',
                memo: '',
              });
            } else if (!isNaN(parseFloat(strVal))) {
              if (!isRanchData) {
                lastFilledWeekIdx = rowEntries.length; // 마지막 유효 항목 인덱스 추적
                rowEntries.push({
                  id: `${locId}-${label}`,
                  seq: locId,
                  storeName: locName,
                  date: actualDate,
                  time: actualTime,
                  weight: parseFloat(strVal),
                  isSkipped: false,
                  weekLabel: label,
                  memo: '', // 나중에 마지막 주차에만 채워넣음
                  category: '커피박 수거',
                  mixture: mixtureColIndex !== -1 && row[mixtureColIndex] !== undefined && row[mixtureColIndex] !== null ? String(row[mixtureColIndex]) : '',
                  temp: tempColIndex !== -1 && row[tempColIndex] !== undefined && row[tempColIndex] !== null ? String(row[tempColIndex]) : '',
                  workingTime: workingTimeColIndex !== -1 && row[workingTimeColIndex] !== undefined && row[workingTimeColIndex] !== null ? String(row[workingTimeColIndex]) : '',
                  depth: depthColIndex !== -1 && row[depthColIndex] !== undefined && row[depthColIndex] !== null ? String(row[depthColIndex]) : '',
                  humidity: humidityColIndex !== -1 && row[humidityColIndex] !== undefined && row[humidityColIndex] !== null ? String(row[humidityColIndex]) : '',
                });
              }
            }
          }
        });

        // 두번째 패스: 가장 마지막에 기록된 주차에만 메모를 붙여서 tempLogs에 추가
        const rowMemo = memoColIndex !== -1 && row[memoColIndex] !== undefined && row[memoColIndex] !== null ? String(row[memoColIndex] || '') : '';
        rowEntries.forEach((entry, idx) => {
          if (idx === lastFilledWeekIdx && rowMemo) {
            tempLogs.push({ ...entry, memo: rowMemo });
          } else {
            tempLogs.push(entry);
          }
        });
      });

      // 주차별 합계 계산 (AnalysisView 용)
      const dynamicWeeks = weekColIndices.map(wi => wi.label);
      if (dynamicWeeks.length > 0) {
        setAvailableWeeks(dynamicWeeks);
      }

      // 정렬 (completed 뒤로, pending 앞으로)
      parsedLocations.sort((a: any, b: any) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return a.id - b.id;
      });

      // Next location logic (isNext) -> 목장 데이터는 메인 수거 동선에서 제외
      let foundNext = false;
      const locationsWithNext = parsedLocations.map((loc: any) => {
        if (loc.category !== '목장 데이터' && loc.isParticipating && loc.status === 'pending' && !foundNext) {
          foundNext = true;
          return { ...loc, isNext: true };
        }
        return { ...loc, isNext: false };
      });

      // Weekly Data for Graph
      const tempWeeklyTotals = dynamicWeeks.map(w => {
        const weekInfo = weekColIndices.find(wi => wi.label === w);
        let weight = 0;
        if (weekInfo) {
          validRows.forEach((row: any[]) => {
            const locName = String(row[nameColIndex]).trim();
            const rawCategory = categoryColIndex !== -1 && row[categoryColIndex] !== undefined && row[categoryColIndex] !== null ? String(row[categoryColIndex]).trim().replace(/\s/g, '') : '';
            const isRanchData = locName === '다원목장' || rawCategory === '제주우유까대기' || rawCategory === '목장데이터';

            if (!isRanchData) {
              const val = row[weekInfo.idx];
              if (val !== undefined && val !== null && val !== "" && !isNaN(parseFloat(val))) {
                weight += parseFloat(val);
              }
            }
          });
        }
        const weekIndex = weekColIndices.findIndex(wi => wi.label === w);
        const targetRows = cafeRows.filter((row: any[]) => participatesInWeek(row, weekIndex));
        // 신규: 이번 주차부터 수거 대상이 된 매장 (첫 주차는 참여일이 그 주차 안에 있는 매장)
        const added = targetRows.filter((row: any[]) => weekIndex > 0
          ? !participatesInWeek(row, weekIndex - 1)
          : (parseJoinDate(row[joinDateColIndex]) ?? 0) >= weekSchedules[0].start).length;
        return { name: w, weight, added, ...countStores(targetRows.map((row: any[]) => cellAt(row, weekColIndices[weekIndex].idx))) };
      });

      setLocations(locationsWithNext);
      setLogs(tempLogs);

      setWeeklyTotals(tempWeeklyTotals);
      setLastSyncTime(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));

      setActiveWeek(weekInProgress ?? null);
      commitWeek(effectiveWeek);

    } catch (e: any) { 
      if (isStale()) return;
      console.error("데이터 연동 에러:", e);
      setErrorMessage(`연동 에러: ${e.message}`); 
    } finally { 
      if (!isStale()) setIsSyncing(false); 
    }
  }, [selectedYear, selectedMonth, selectedWeek]);

  // Initial Load
  useEffect(() => {
    // 동기화가 스스로 주차를 바꾼 경우에는 이미 그 주차 데이터를 들고 있으므로 다시 요청하지 않음
    if (loadedPeriodKey.current === `${selectedYear}|${selectedMonth}|${selectedWeek}`) {
      latestRequestId.current++; // 되돌아온 경우, 진행 중이던 다른 주차 요청의 응답은 버림
      setIsSyncing(false);
      savePeriod({ year: selectedYear, month: selectedMonth, week: selectedWeek });
      return;
    }
    if (!autoSelectWeek.current) savePeriod({ year: selectedYear, month: selectedMonth, week: selectedWeek });
    syncWithSupabase(selectedYear, selectedMonth, selectedWeek);
  }, [selectedYear, selectedMonth, selectedWeek, syncWithSupabase]);

  // Derived state for Home View -> 목장 데이터 제외
  const cafeLocations = locations.filter(l => l.category !== '목장 데이터');
  // 선택한 주차에 이미 참여 중인 매장만 수거 대상으로 셈
  const weekLocations = cafeLocations.filter(l => l.isParticipating);
  const nextLocation = weekLocations.find(l => l.isNext);
  const pendingLocations = weekLocations.filter(l => l.status === 'pending');
  const completedLocations = weekLocations.filter(l => l.status === 'done' || l.status === 'skipped');

  const progress = Math.round((completedLocations.length / (weekLocations.length || 1)) * 100);

  // 지금 기록해야 할 주차가 아닌 다른 기간을 보고 있는지
  const isViewingOtherPeriod = hasLoaded && !isSyncing && (
    selectedYear !== currentYear || selectedMonth !== currentMonth || (activeWeek !== null && selectedWeek !== activeWeek)
  );
  const goToActiveWeek = () => {
    autoSelectWeek.current = true;
    loadedPeriodKey.current = '';
    setSelectedYear(currentYear);
    setSelectedMonth(currentMonth);
    syncWithSupabase(currentYear, currentMonth, selectedWeek);
  };

  const openRecordModal = (storeName = '') => {
    setTargetStore(storeName);
    setIsInputModalOpen(true);
  };

  const headerSelectClass = `min-h-[44px] px-2 rounded-xl border-none font-black text-base cursor-pointer ${isDarkMode ? 'bg-white/5 text-white' : 'bg-white text-gray-900 shadow-sm'}`;

  return (
    <div className={`flex flex-col h-[100dvh] overflow-hidden transition-colors duration-500 ${isDarkMode ? "dark bg-[#1C1C1E] text-[#F5F5F7]" : "bg-[#F5F5F7] text-[#1D1D1F]"}`}>
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        isDarkMode={isDarkMode} 
      />
      
      <main className={`flex-1 min-h-0 overflow-y-auto [-webkit-overflow-scrolling:touch] p-4 md:p-6 lg:p-6 transition-all duration-300 lg:ml-[100px] flex flex-col`}>
        <div className="w-full min-h-full flex flex-col">
          {/* Header */}
          <header className="p-3 md:p-5 rounded-[28px] mb-4 md:mb-6 gap-3 shrink-0 glass flex flex-col md:flex-row justify-between md:items-center">
            {activeTab === 'stores' ? (
              <h2 className={`min-h-[44px] px-2 flex items-center gap-2 text-xl font-black ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                매장 연락처
                {storeContacts.length > 0 && <span className={`text-sm font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>참여 {storeContacts.filter(s => !s.hasLeft).length}곳</span>}
              </h2>
            ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="연도"
                value={selectedYear}
                onChange={(e) => {
                  const newYear = e.target.value;
                  autoSelectWeek.current = true;
                  setSelectedYear(newYear);
                  if (newYear === '2025' && ['1월', '2월', '3월'].includes(selectedMonth)) {
                    setSelectedMonth('4월');
                  }
                }}
                className={headerSelectClass}
              >
                {availableYears.map(y => <option key={y} value={y}>{y}년</option>)}
              </select>
              <select
                aria-label="월"
                value={selectedMonth}
                onChange={(e) => {
                  autoSelectWeek.current = true; // 월 변경 시에는 그 달의 진행 중인 주차를 선택
                  setSelectedMonth(e.target.value);
                }}
                className={headerSelectClass}
              >
                {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              {/* 기록실은 화면 안에 주차 탭이 따로 있고, 전체량은 월 단위로 본다 */}
              {activeTab !== 'analysis' && activeTab !== 'logistics' && (
                <select
                  aria-label="주차"
                  value={selectedWeek}
                  onChange={(e) => {
                    autoSelectWeek.current = false;
                    setSelectedWeek(e.target.value);
                  }}
                  className={headerSelectClass}
                >
                  {availableWeeks.map(w => <option key={w} value={w}>{w}</option>)}
                </select>
              )}
              {lastSyncTime && <span className={`text-xs hidden sm:inline ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{lastSyncTime} 업데이트</span>}
            </div>
            )}

            <div className="flex items-center gap-2 md:gap-6 w-full md:w-auto justify-between md:justify-end">
              {/* Weather Widget (Small - Header) */}
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/10 shadow-sm ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                <div className="w-7 h-7 rounded-lg bg-[#059669]/10 flex items-center justify-center text-[#059669]">
                  {weather.condition === '맑음' ? <Sun size={14} /> : weather.condition === '비/눈' ? <CloudRain size={14} /> : <Cloud size={14} />}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-[#8E8E93] leading-none">제주</span>
                  <span className={`text-sm font-bold leading-none ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{weather.temp}°</span>
                </div>
              </div>

              {/* Vehicle Status */}
              <div className={`flex items-center gap-3 px-3 md:px-4 py-2 rounded-2xl border border-white/10 shadow-sm ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#059669] rounded-full animate-pulse shadow-[0_0_10px_rgba(5,150,105,0.5)]"></span>
                  <span className={`text-xs font-bold tracking-wide whitespace-nowrap ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>815소 4465</span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2 md:gap-3 md:pl-2">
                <button aria-label={isDarkMode ? '밝은 화면으로 전환' : '어두운 화면으로 전환'} onClick={() => setIsDarkMode(!isDarkMode)} className={`p-3 rounded-full transition-all active:scale-95 ${isDarkMode ? 'bg-yellow-400 text-black' : 'bg-white text-gray-400 hover:text-gray-600 shadow-sm'}`}>
                  {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
                </button>
                <button aria-label="데이터 새로고침" onClick={() => { syncWithSupabase(selectedYear, selectedMonth, selectedWeek); loadContacts(); }} disabled={isSyncing} className={`p-3 rounded-full hover:opacity-80 active:scale-95 transition-all ${isDarkMode ? 'bg-gray-800' : 'bg-[#059669] text-white shadow-lg shadow-emerald-500/20'}`}>
                  <RefreshCw size={20} className={`${isSyncing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </header>

          {errorMessage && (
            <div role="alert" className={`shrink-0 mb-4 md:mb-6 p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-bold ${isDarkMode ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-red-50 border-red-200 text-red-700'}`}>
              <span className="min-w-0 break-words">{errorMessage}</span>
              <button
                onClick={() => syncWithSupabase(selectedYear, selectedMonth, selectedWeek)}
                className="shrink-0 min-h-[44px] px-4 rounded-xl bg-red-600 text-white font-black"
              >
                다시 시도
              </button>
            </div>
          )}

          {activeTab === 'home' && isViewingOtherPeriod && (
            <div className={`shrink-0 mb-4 md:mb-6 p-3 pl-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-bold ${isDarkMode ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <span>진행 중인 주차가 아닌 {selectedMonth} {selectedWeek}를 보고 있습니다.</span>
              <button
                onClick={goToActiveWeek}
                className="shrink-0 min-h-[44px] px-4 rounded-xl bg-amber-500 text-black font-black"
              >
                진행 중 주차로
              </button>
            </div>
          )}

          {/* Main Content Sections with Animations */}
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div 
                key="home"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="flex flex-col gap-4 md:gap-6 flex-1"
              >
                {/* Progress Bar Card (Count based) */}
                <div className={`shrink-0 backdrop-blur-xl border shadow-sm rounded-[28px] px-5 py-4 flex items-center gap-5 glass`}>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-sm font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{selectedWeek} 수거 진행률</span>
                      <span className="text-sm font-bold text-[#059669]">{completedLocations.length}/{weekLocations.length}곳 · {progress}%</span>
                    </div>
                    <div className="w-full h-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 1, ease: "circOut" }}
                        className="h-full bg-[#059669] rounded-full shadow-[0_0_12px_rgba(5,150,105,0.4)]"
                      />
                    </div>
                  </div>
                  <div className="text-right border-l border-emerald-100 dark:border-emerald-500/20 pl-6">
                    <p className={`text-xs font-bold uppercase tracking-widest mb-0.5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>남은 곳</p>
                    <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-[#1D1D1F]'}`}>{pendingLocations.length} <span className="text-sm text-gray-500 font-medium">곳</span></p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
                  {/* Left Column - Next Destination */}
                  <section className="col-span-1 lg:col-span-8 min-w-0">
                    <NextDestination 
                      location={nextLocation} 
                      weekLabel={selectedWeek}
                      hasStores={weekLocations.length > 0}
                      isLoading={isSyncing}
                      contact={nextLocation && findContact(storeContacts, nextLocation.name)}
                      onRecordClick={openRecordModal} 
                      isDarkMode={isDarkMode} 
                    />
                  </section>

                  {/* Right Column - Weather */}
                  <section className="col-span-1 lg:col-span-4 min-w-0">
                    <RightColumn 
                      weather={weather} 
                      forecast={forecast}
                      completedRoutes={completedLocations} 
                      isDarkMode={isDarkMode} 
                    />
                  </section>
                </div>
              </motion.div>
            )}

            {activeTab === 'analysis' && (
              <motion.div
                key="analysis"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
              >
                <AnalysisView 
                  locations={cafeLocations} 
                  weeklyTotals={weeklyTotals} 
                  selectedWeek={selectedWeek}
                  availableYears={availableYears}
                  selectedYear={selectedYear}
                  availableMonths={availableMonths} 
                  selectedMonth={selectedMonth} 
                  syncWithGoogleSheet={(y, m) => {
                    if (y === selectedYear && m === selectedMonth) return;
                    autoSelectWeek.current = true;
                    setSelectedYear(y);
                    setSelectedMonth(m);
                  }} 
                  isDarkMode={isDarkMode} 
                />
              </motion.div>
            )}

            {activeTab === 'ai_insights' && (
              <motion.div
                key="ai_insights"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
              >
                <AIInsightsView isDarkMode={isDarkMode} />
              </motion.div>
            )}

            {activeTab === 'stores' && (
              <motion.div
                key="stores"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <StoresView
                  stores={storeContacts}
                  isLoading={isLoadingContacts}
                  error={contactsError}
                  onRetry={loadContacts}
                  collectionStoreNames={weekLocations.map(l => l.name)}
                  isDarkMode={isDarkMode}
                />
              </motion.div>
            )}

            {activeTab === 'logistics' && (
              <motion.div
                key="logistics"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <LogisticsView 
                  logs={logs} 
                  searchTerm={searchTerm} 
                  setSearchTerm={setSearchTerm} 
                  onEdit={(log) => {
                    setEditingRecord(log);
                    setTargetStore(log.storeName);
                    setIsInputModalOpen(true);
                  }}
                  isDarkMode={isDarkMode} 
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  initialWeek={selectedWeek}
                  onRefresh={async () => {
                    await syncWithSupabase(selectedYear, selectedMonth, selectedWeek);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} isDarkMode={isDarkMode} />

      {/* Input Modal */}
      <AnimatePresence>
        {isInputModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              role="dialog"
              aria-modal="true"
              aria-label={editingRecord ? '기록 수정' : '기록 등록'}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.2 }}
              className="w-full sm:max-w-[500px]"
            >
              <DataInputView 
                locations={locations}
                availableYears={availableYears}
                selectedYear={selectedYear}
                availableMonths={availableMonths}
                selectedMonth={selectedMonth}
                availableWeeks={availableWeeks}
                selectedWeek={selectedWeek}
                initialStoreName={targetStore} 
                editRecord={editingRecord}
                onClose={() => {
                  setIsInputModalOpen(false);
                  setEditingRecord(null);
                }}
                onSuccess={(year, month, week, storeName, weight, date, time) => {
                  const newSubmissions = {
                    ...submissionsRef.current,
                    [`${storeName}-${week}`]: { date, time }
                  };
                  submissionsRef.current = newSubmissions;
                  localStorage.setItem('recentSubmissions', JSON.stringify(newSubmissions));
                  
                  setIsInputModalOpen(false);
                  setEditingRecord(null);
                  setIsSuccessModalOpen(true);
                  
                  // 방금 기록한 주차를 그대로 유지
                  autoSelectWeek.current = false;
                  loadedPeriodKey.current = '';
                  savePeriod({ year, month, week });
                  setSelectedYear(year);
                  setSelectedMonth(month);
                  setSelectedWeek(week);
                  syncWithSupabase(year, month, week);
                }} 
                isDarkMode={isDarkMode} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Success Modal */}
      <AnimatePresence>
        {isSuccessModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`glass p-8 rounded-[40px] max-w-sm w-full text-center shadow-2xl relative overflow-hidden`}
            >
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="w-10 h-10 text-emerald-500" />
              </div>
              <h3 className={`text-2xl font-black mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>저장 완료!</h3>
              <p className="text-gray-500 font-medium mb-1 text-sm">기록이 성공적으로 전송되었습니다.</p>
              <p className="text-emerald-500/80 font-bold mb-8 text-xs">{countdown}초 뒤에 자동으로 확인됩니다.</p>
              <button 
                onClick={() => setIsSuccessModalOpen(false)}
                className="w-full bg-[#059669] text-white py-4 rounded-2xl font-black text-lg shadow-lg shadow-emerald-500/30 active:scale-95 transition-all"
              >
                확인
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
