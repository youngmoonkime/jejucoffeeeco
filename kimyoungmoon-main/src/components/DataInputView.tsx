import { useState, useEffect, FormEvent, ReactNode } from 'react';
import { RefreshCw, Truck, X } from 'lucide-react';
import { APPS_SCRIPT_URLS } from '../utils/constants';

interface Location {
  id: number;
  name: string;
  note?: string;
}

interface DataInputViewProps {
  locations: Location[];
  availableYears: string[];
  selectedYear: string;
  availableMonths: string[];
  selectedMonth: string;
  availableWeeks: string[];
  selectedWeek?: string; // Add selectedWeek prop
  initialStoreName?: string;
  editRecord?: any; 
  onSuccess: (year: string, month: string, week: string, storeName: string, weight: number, date: string, time: string) => void;
  onClose: () => void;
  isDarkMode: boolean;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 ml-1">{label}</span>
      {children}
    </label>
  );
}

export default function DataInputView({ locations, availableYears, selectedYear, availableMonths, selectedMonth, availableWeeks, selectedWeek, initialStoreName, editRecord, onSuccess, onClose, isDarkMode }: DataInputViewProps) {
  const [inputData, setInputData] = useState({ 
    year: editRecord?.year || selectedYear || '', 
    month: editRecord?.month || selectedMonth || '', 
    week: editRecord?.week || editRecord?.weekLabel || selectedWeek || availableWeeks[0] || '', 
    storeName: editRecord?.storeName || initialStoreName || '', 
    weight: editRecord?.weight?.toString() || '',
    date: editRecord?.date || (() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    })(),
    time: editRecord?.time || (() => {
      const d = new Date();
      const h = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${h}:${min}`;
    })(),
    category: editRecord?.category || '커피박 수거',
    memo: editRecord?.memo || '',
    mixture: editRecord?.mixture || '',
    temp: editRecord?.temp || '',
    workingTime: editRecord?.workingTime || '',
    depth: editRecord?.depth || '',
    humidity: editRecord?.humidity || '',
    moisture: editRecord?.moisture || ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => { if (availableYears.length > 0 && !inputData.year) setInputData(d => ({...d, year: availableYears[0]})); }, [availableYears]);
  useEffect(() => { if (availableMonths.length > 0 && !inputData.month) setInputData(d => ({...d, month: availableMonths[0]})); }, [availableMonths]);
  useEffect(() => { if (availableWeeks.length > 0 && !inputData.week) setInputData(d => ({...d, week: availableWeeks[0]})); }, [availableWeeks]);
  useEffect(() => { if (initialStoreName && !editRecord) setInputData(d => ({...d, storeName: initialStoreName})); }, [initialStoreName, editRecord]);

  // 매장 선택 시 비고(특이사항) 자동 동기화
  useEffect(() => {
    if (editRecord) return;
    const matched = locations.find(l => l.name === inputData.storeName);
    if (matched?.note) {
      setInputData(d => ({ ...d, memo: matched.note! }));
    }
  }, [inputData.storeName]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); 
    if (inputData.storeName === "") return;
    if (inputData.weight === "") return;
    
    setIsSubmitting(true);
    try {
      const location = locations.find(l => l.name === inputData.storeName);
      if (!location) throw new Error("매장 정보를 찾을 수 없습니다.");

      const urlBase = APPS_SCRIPT_URLS[inputData.year];
      if (!urlBase) {
        throw new Error(`${inputData.year}년 데이터 주소가 설정되지 않았습니다.`);
      }

      console.log("전송 데이터:", inputData); // Debugging

      const response = await fetch(urlBase, { 
        method: 'POST', 
        mode: 'no-cors', 
        headers: { 'Content-Type': 'text/plain' }, 
        body: JSON.stringify({
          ...inputData,
          weight: inputData.weight.toString()
        }) 
      });

      setTimeout(async () => { 
        await onSuccess(inputData.year, inputData.month, inputData.week, inputData.storeName, parseFloat(inputData.weight), inputData.date, inputData.time); 
        setInputData(p => ({ ...p, weight: '', memo: '', mixture: '', temp: '', workingTime: '', depth: '', humidity: '', moisture: '' }));
        setIsSubmitting(false); 
      }, 1500); // 500ms -> 1500ms

    } catch (error: any) { 
      console.error("저장 실패:", error);
      alert("저장 중 오류가 발생했습니다: " + error.message);
      setIsSubmitting(false); 
    }
  };

  const fieldClass = `w-full min-h-[52px] px-3 border-none rounded-2xl font-bold text-base ${isDarkMode ? 'bg-white/5 text-white' : 'bg-[#F5F5F7] text-gray-900'}`;
  const storeOptions = [...locations].sort((a, b) => a.id - b.id);

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex flex-col max-h-[94dvh] rounded-t-[28px] sm:rounded-[32px] shadow-2xl border overflow-hidden ${isDarkMode ? 'bg-[#1C1C1E] border-white/10' : 'bg-white border-gray-200'}`}
    >
      <div className="shrink-0 flex items-center justify-between gap-3 pl-5 pr-3 pt-3 pb-2">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            {editRecord ? '기록 수정' : '기록 등록'}
          </h2>
          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-500`}>
            {inputData.category}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-full transition-colors ${isDarkMode ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-4">
        <Field label="지점">
          <select
            value={inputData.storeName}
            onChange={e => setInputData({...inputData, storeName: e.target.value})}
            className={fieldClass}
            required
          >
            <option value="">매장 선택</option>
            {storeOptions.map(loc => (
              <option key={loc.id} value={loc.name}>{loc.id}. {loc.name}</option>
            ))}
          </select>
        </Field>

        <Field label="중량 (kg)">
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={inputData.weight}
            onChange={e => setInputData({...inputData, weight: e.target.value})}
            className={`w-full h-[72px] border-none rounded-2xl font-black text-[32px] text-center ${isDarkMode ? 'bg-white/5 text-white' : 'bg-[#F5F5F7] text-gray-900'}`}
            placeholder="0.0"
            required
          />
        </Field>

        <div className="grid grid-cols-3 gap-2">
          <Field label="연도">
            <select value={inputData.year} onChange={e => setInputData({...inputData, year: e.target.value})} className={fieldClass}>
              {availableYears.map(y => <option key={y} value={y}>{y}년</option>)}
            </select>
          </Field>
          <Field label="월">
            <select value={inputData.month} onChange={e => setInputData({...inputData, month: e.target.value})} className={fieldClass}>
              {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="주차">
            <select value={inputData.week} onChange={e => setInputData({...inputData, week: e.target.value})} className={fieldClass}>
              {availableWeeks.map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="작업 날짜">
            {editRecord ? (
              <span className={`${fieldClass} flex items-center opacity-60`}>{inputData.date}</span>
            ) : (
              <input type="date" value={inputData.date} onChange={e => setInputData({...inputData, date: e.target.value})} className={fieldClass} required />
            )}
          </Field>
          <Field label="작업 시간">
            {editRecord ? (
              <span className={`${fieldClass} flex items-center opacity-60`}>{inputData.time}</span>
            ) : (
              <input type="time" value={inputData.time} onChange={e => setInputData({...inputData, time: e.target.value})} className={fieldClass} required />
            )}
          </Field>
        </div>

        <Field label="메모 (특이사항)">
          <textarea
            value={inputData.memo}
            onChange={e => setInputData({...inputData, memo: e.target.value})}
            rows={2}
            className={`${fieldClass} py-3 resize-none`}
            placeholder="특이사항이 있으면 입력하세요..."
          />
        </Field>
      </div>

      {/* 저장 버튼은 스크롤과 무관하게 항상 보이도록 하단에 고정 */}
      <div className={`shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t ${isDarkMode ? 'border-white/10' : 'border-gray-100'}`}>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[60px] bg-[#059669] text-white rounded-2xl font-black text-lg flex justify-center items-center gap-2 hover:bg-[#047857] transition-colors disabled:opacity-70 disabled:cursor-not-allowed tracking-tight"
        >
          {isSubmitting ? <RefreshCw className="animate-spin" /> : <Truck size={24} />}
          {isSubmitting ? '저장 중…' : `${inputData.month} ${inputData.week}에 ${editRecord ? '수정 저장' : '저장'}`}
        </button>
      </div>
    </form>
  );
}
