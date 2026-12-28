import { RefreshCw } from 'lucide-react';
import { NAV_ITEMS } from '../utils/navItems';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDarkMode: boolean;
}

/** 넓은 화면(lg 이상)용 좌측 메뉴. 휴대폰/태블릿에서는 BottomNav가 대신한다. */
export default function Sidebar({ activeTab, setActiveTab, isDarkMode }: SidebarProps) {
  const inactiveClass = isDarkMode ? 'text-gray-400 hover:bg-white/10 hover:text-white' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700';

  return (
    <aside
      className={`hidden lg:flex fixed left-4 top-4 bottom-4 z-50 w-[88px] rounded-[32px] flex-col items-center py-8 border glass ${isDarkMode ? 'border-gray-800' : 'border-white/60 shadow-xl shadow-gray-200/50'}`}
    >
      <div className="mb-10 w-12 h-12 rounded-2xl bg-[#059669] flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
        <RefreshCw className="w-6 h-6" />
      </div>

      <nav aria-label="주요 메뉴" className="flex-1 flex flex-col gap-3 w-full px-3">
        {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full h-16 rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors ${isActive ? 'bg-[#059669] text-white shadow-lg shadow-emerald-500/20' : inactiveClass}`}
            >
              <Icon className="w-6 h-6" />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm">
        <img
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuC96NKTCCIMjn9zxHwjfN-DLy3ZpUpOAH4c4wQgW2yPFCDzZ8zlRNYqc37NHPTKOA25XqEjDwyP8XNvEalgXCJz3Dc2XGVo6iPmYpIVxUpTocTYAuieAh61rX8zdZI5Dp98XcDg8XvkIZ7pHtrI-Lujoy235SPIGlOyiGJN9Nh_Vl1IEvOLLwTo6_wgkFQFuGQu9Zipd7tUdHuWl6ebHIL6sMLoPlocywswI38q8MD1PpjbsiyoKVYHhIJcA68Jrt4K2ySACm9Ku_nD"
          alt="사용자"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    </aside>
  );
}
