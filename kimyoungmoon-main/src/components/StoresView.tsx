import { useState } from 'react';
import { MapPin, Phone, RefreshCw, Search } from 'lucide-react';
import { findContact, mapHref, telHref, type StoreContact } from '../utils/storeDirectory';

interface StoresViewProps {
  stores: StoreContact[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  /** 현재 불러온 수거 시트의 매장명. 연락처를 찾을 수 없는 매장을 알려주는 데 쓴다. */
  collectionStoreNames: string[];
  isDarkMode: boolean;
}

export default function StoresView({ stores, isLoading, error, onRetry, collectionStoreNames, isDarkMode }: StoresViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const strong = isDarkMode ? 'text-white' : 'text-gray-900';
  const muted = isDarkMode ? 'text-gray-400' : 'text-gray-500';
  const linkClass = `min-h-[48px] px-3 py-2 rounded-xl flex items-center gap-3 font-bold transition-colors ${isDarkMode ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-gray-50 text-gray-900 hover:bg-gray-100'}`;

  const normalize = (text: string) => text.replace(/\s/g, '').toLowerCase();
  const keyword = normalize(searchTerm);
  const visibleStores = stores
    .filter((s) => normalize(s.name + s.address).includes(keyword))
    .sort((a, b) => Number(a.hasLeft) - Number(b.hasLeft) || a.name.localeCompare(b.name, 'ko'));
  const unmatchedNames = stores.length > 0 ? collectionStoreNames.filter((name) => !findContact(stores, name)) : [];

  return (
    <div className="max-w-[1100px] mx-auto space-y-4">
      <div className="relative">
        <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} size={18} />
        <input
          type="search"
          aria-label="매장명 또는 주소 검색"
          placeholder="매장명 또는 주소로 검색"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`w-full min-h-[52px] pl-11 pr-4 rounded-2xl text-base font-bold ${isDarkMode ? 'bg-white/5 text-white' : 'bg-white text-gray-900 shadow-sm'}`}
        />
      </div>

      {error && (
        <div role="alert" className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-bold ${isDarkMode ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-red-50 border-red-200 text-red-700'}`}>
          <span className="min-w-0 break-words">매장 목록을 불러오지 못했습니다. {error}</span>
          <button onClick={onRetry} className="shrink-0 min-h-[44px] px-4 rounded-xl bg-red-600 text-white font-black">다시 시도</button>
        </div>
      )}

      {unmatchedNames.length > 0 && !keyword && (
        <div className={`p-4 rounded-2xl border text-sm ${isDarkMode ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
          <p className="font-black">연락처와 연결되지 않은 매장 {unmatchedNames.length}곳</p>
          <p className="mt-1 font-medium">{unmatchedNames.join(', ')}</p>
          <p className="mt-1 font-medium opacity-80">'참여매장 리스트' 시트에 없거나 이름이 수거 시트와 다릅니다. 이름을 똑같이 맞추면 자동으로 연결됩니다.</p>
        </div>
      )}

      {isLoading && stores.length === 0 && (
        <p className={`py-16 flex items-center justify-center gap-2 font-bold ${muted}`}><RefreshCw size={18} className="animate-spin" /> 불러오는 중…</p>
      )}
      {stores.length > 0 && visibleStores.length === 0 && <p className={`py-16 text-center font-bold ${muted}`}>검색 결과가 없습니다.</p>}

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleStores.map((store) => {
          const detail = store.addressDetail && !store.address.includes(store.addressDetail) ? ` ${store.addressDetail}` : '';
          const phones = [
            { label: '담당자', number: store.managerPhone },
            { label: '대표자', number: store.ownerPhone },
          ].filter((p) => p.number !== '');
          return (
            <li key={store.name} className={`glass border p-4 rounded-[24px] ${store.hasLeft ? 'opacity-60' : ''}`}>
              <h3 className={`text-lg font-black px-1 mb-2 ${strong}`}>
                {store.name}{' '}
                {store.hasLeft && <span className="ml-1 px-2 py-0.5 rounded-md text-xs font-bold bg-red-500/10 text-red-500">탈퇴</span>}
              </h3>
              <div className="space-y-2">
                {store.address ? (
                  <a href={mapHref(store.name, store.address)} target="_blank" rel="noopener noreferrer" aria-label={`${store.name} 지도에서 보기`} className={linkClass}>
                    <MapPin size={18} className="shrink-0 text-emerald-500" />
                    <span className="min-w-0 text-sm">{store.address}{detail}</span>
                  </a>
                ) : <p className={`px-1 text-sm font-medium ${muted}`}>등록된 주소가 없습니다.</p>}
                {phones.map(({ label, number }) => (
                  <a key={label} href={telHref(number)} aria-label={`${store.name} ${label}에게 전화`} className={linkClass}>
                    <Phone size={18} className="shrink-0 text-emerald-500" />
                    <span className={`text-sm ${muted}`}>{label}</span>
                    <span className="tabular-nums">{number}</span>
                  </a>
                ))}
                {phones.length === 0 && <p className={`px-1 text-sm font-medium ${muted}`}>등록된 연락처가 없습니다.</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
