import { NAV_ITEMS } from '../utils/navItems';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDarkMode: boolean;
}

/** 휴대폰/태블릿용 하단 메뉴. 넓은 화면(lg 이상)에서는 Sidebar가 대신한다. */
export default function BottomNav({ activeTab, setActiveTab, isDarkMode }: BottomNavProps) {
  return (
    <nav
      aria-label="주요 메뉴"
      className={`lg:hidden shrink-0 grid grid-cols-4 border-t px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] ${isDarkMode ? 'bg-[#1C1C1E] border-white/10' : 'bg-white border-gray-200'}`}
    >
      {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors ${isActive ? (isDarkMode ? 'text-emerald-400 bg-emerald-500/10' : 'text-emerald-700 bg-emerald-50') : (isDarkMode ? 'text-gray-400' : 'text-gray-500')}`}
          >
            <Icon className="w-5 h-5" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
