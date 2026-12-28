import { MapPin, PlusCircle, Navigation, FileText, History, Check, RefreshCw, Phone } from 'lucide-react';
import { mapHref, telHref, type StoreContact } from '../utils/storeDirectory';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface NextDestinationProps {
  location: any;
  contact?: StoreContact;
  weekLabel: string;
  hasStores: boolean;
  isLoading: boolean;
  onRecordClick: (storeName?: string, forceCategory?: string) => void;
  isDarkMode: boolean;
}

export default function NextDestination({ location, contact, weekLabel, hasStores, isLoading, onRecordClick, isDarkMode }: NextDestinationProps) {
  if (!location) {
    // 데이터가 아직 없을 때 "수거 완료"로 보이지 않도록 구분
    const Icon = hasStores ? Check : RefreshCw;
    const title = hasStores ? `${weekLabel} 수거 완료!` : isLoading ? '불러오는 중…' : '표시할 매장이 없습니다';
    const message = hasStores
      ? '이번 주차의 모든 매장이 기록되었습니다.'
      : isLoading ? '구글 시트에서 매장 목록을 가져오고 있습니다.' : '연도와 월을 확인하거나 새로고침해 주세요.';
    return (
      <div className="glass rounded-[32px] p-6 md:p-10 flex flex-col items-center justify-center text-center min-h-[300px] md:min-h-[400px]">
        <div className="bg-emerald-500/10 p-5 rounded-full mb-5">
          <Icon className={`w-10 h-10 text-emerald-500 ${!hasStores && isLoading ? 'animate-spin' : ''}`} />
        </div>
        <h2 className={`text-2xl md:text-3xl font-extrabold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{title}</h2>
        <p className={`text-sm md:text-base ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{message}</p>
      </div>
    );
  }

  // 현장에서는 담당자에게 먼저 전화하고, 담당자 번호가 없으면 대표자에게 연결
  const phone = contact?.managerPhone || contact?.ownerPhone;
  const phoneOwner = contact?.managerPhone ? '담당자' : '대표자';
  const subActionClass = `min-h-[52px] md:min-h-[60px] px-4 rounded-2xl font-bold flex items-center justify-center gap-2 border transition-all active:scale-95 ${isDarkMode ? 'bg-white/5 text-white border-white/10 hover:bg-white/10' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`;

  // 실제 데이터 기반 이력 (history prop이 없을 경우 mock 데이터 유지)
  const historyData = location.history || [
    { name: '1주차', weight: 0 },
    { name: '2주차', weight: 0 },
    { name: '3주차', weight: 0 },
  ];

  return (
      <div className={`glass rounded-[32px] p-6 md:p-8 relative overflow-hidden group h-full flex flex-col shadow-2xl shadow-emerald-500/5`}>
        {/* Background Decoration */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700 pointer-events-none"></div>
        
        <div className="relative z-10 flex-1 flex flex-col">
          {/* Header Section */}
          <div className="flex items-center gap-2 mb-4">
            <span className="text-emerald-500 text-sm font-bold">• {location.id}번 경로 · {weekLabel}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>

          <div className="mb-6">
            <h2 className={`text-3xl md:text-4xl font-black mb-2 leading-tight tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{location.name}</h2>
            <div className="flex items-center gap-3 flex-wrap">
              <p className={`text-sm md:text-base flex items-center gap-2 font-medium ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
                {contact?.address || '제주시 지역'}
              </p>
              {location.joinDate && (
                <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  참여일 {location.joinDate}
                </span>
              )}
              {location.leaveDate && (
                <span className="text-xs font-bold text-red-400 bg-red-400/10 px-2 py-0.5 rounded-full">
                  탈퇴일 {location.leaveDate}
                </span>
              )}
            </div>
          </div>

          {/* 휴대폰에서는 기록 버튼이 첫 화면에 보이도록 상세 정보보다 위에 둔다 */}
          <div className="order-last md:order-none grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 md:mb-6 flex-1">
            {/* Left: Status & Memo */}
            <div className="space-y-4 flex flex-col">
               {/* Status Cards Row */}
               <div className="grid grid-cols-2 gap-3">
                  <div className={`p-4 rounded-2xl border transition-colors ${isDarkMode ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-gray-50 border-gray-100 hover:bg-white'}`}>
                    <p className={`text-xs font-bold uppercase mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`}>수거 주기</p>
                    <p className={`text-base font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>주간</p>
                  </div>
                  <div className={`p-4 rounded-2xl border transition-colors ${isDarkMode ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100'}`}>
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase mb-1">상태</p>
                    <div className="flex items-center gap-2 text-[#059669]">
                      <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse"></span>
                      <span className="text-base font-bold whitespace-nowrap">대기중</span>
                    </div>
                  </div>
               </div>

               {/* Memo Section */}
               <div className={`p-5 rounded-3xl border flex-1 flex flex-col transition-all ${isDarkMode ? 'bg-amber-500/[0.08] border-amber-500/20' : 'bg-amber-50/50 border-amber-100 hover:bg-amber-50'}`}>
                  <div className="flex items-center gap-2 mb-3 text-amber-600 dark:text-amber-400">
                    <FileText size={16} />
                    <span className="text-xs font-bold uppercase tracking-wider">특이사항 / 메모</span>
                  </div>
                  <div className={`text-sm leading-relaxed space-y-1 font-medium ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    {location.note ? (
                      location.note.split('\n').map((line: string, idx: number) => (
                        <div key={idx} className="flex items-start gap-2">• <span>{line}</span></div>
                      ))
                    ) : (
                      <div className="flex items-center gap-2">• <span className="opacity-50">등록된 특이사항이 없습니다.</span></div>
                    )}
                  </div>
               </div>
            </div>

            {/* Right: Last Week Record & Graph */}
            <div className={`p-5 rounded-3xl border flex flex-col justify-between transition-all ${isDarkMode ? 'bg-emerald-500/[0.03] border-emerald-500/20' : 'bg-emerald-50/30 border-emerald-100/50 hover:bg-emerald-50'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className={`flex items-center gap-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`}>
                  <History size={16} className="text-emerald-500" />
                  <span className="text-xs font-bold uppercase tracking-wider">전 주차 수거 기록</span>
                </div>
              </div>
              
              <div className="flex items-end justify-between mb-4">
                <div className="flex items-baseline gap-1">
                  <span className={`text-4xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {location.lastWeekWeight || 0}
                  </span>
                  <span className={`text-lg font-bold ${isDarkMode ? 'text-emerald-500' : 'text-emerald-600'}`}>kg</span>
                </div>
              </div>

              {/* Enhanced History Graph */}
              <div className="flex-1 w-full min-h-[120px] mb-2" style={{ minWidth: 0, minHeight: 120 }}>
                <ResponsiveContainer width="100%" height={120}>
                  <AreaChart data={historyData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fill: isDarkMode ? '#6B7280' : '#9CA3AF', fontWeight: 600 }}
                      dy={10}
                    />
                    <Tooltip 
                      contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 8px 16px rgba(0,0,0,0.1)', backgroundColor: isDarkMode ? '#1C1C1E' : '#fff', fontSize: '12px'}}
                      itemStyle={{color: '#059669', fontWeight: '800'}}
                      cursor={{ stroke: '#059669', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    <Area type="monotone" dataKey="weight" stroke="#059669" strokeWidth={3} fillOpacity={1} fill="url(#colorWeight)" dot={{ r: 3, fill: '#059669', strokeWidth: 2, stroke: isDarkMode ? '#111827' : '#fff' }} activeDot={{ r: 5, strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-3 border-t border-emerald-500/10 flex justify-between items-center bg-white/5 dark:bg-transparent -mx-5 px-5 py-2 mt-2">
                <span className={`text-xs font-bold ${isDarkMode ? 'text-gray-500' : 'text-gray-400'} uppercase tracking-widest`}>이번달 누적 수거량</span>
                <span className={`text-sm font-black ${isDarkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  {location.total || 0} kg
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 md:flex gap-3 mb-6 md:mb-0 md:mt-auto">
            <button 
              onClick={() => onRecordClick(location.name)}
              className="col-span-2 md:flex-1 min-h-[60px] bg-[#059669] text-white px-4 rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-[#047857] transition-all shadow-xl shadow-emerald-500/20 active:scale-95 text-lg md:text-xl tracking-tight"
            >
              <PlusCircle className="w-6 h-6" />
              수거 기록하기
            </button>
            <a
              href={mapHref(location.name, contact?.address)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${subActionClass} ${phone ? '' : 'col-span-2'}`}
            >
              <Navigation className="w-5 h-5 text-emerald-500" />
              지도
            </a>
            {phone && (
              <a href={telHref(phone)} aria-label={`${location.name} ${phoneOwner}에게 전화`} className={subActionClass}>
                <Phone className="w-5 h-5 text-emerald-500" />
                {phoneOwner} 전화
              </a>
            )}
          </div>
        </div>
      </div>
  );
}
