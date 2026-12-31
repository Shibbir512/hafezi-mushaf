import { memo } from 'react';
import { BookOpen, Grid3X3, MoonStar } from 'lucide-react';
import type { AppView } from '../types/mushaf';

interface AppTabBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  compact?: boolean;
}

const TAB_ITEMS: readonly {
  view: AppView;
  labelBn: string;
  Icon: typeof BookOpen;
}[] = [
  { view: 'mushaf', labelBn: 'মুসহাফ', Icon: BookOpen },
  { view: 'heatmap', labelBn: 'হিটম্যাপ', Icon: Grid3X3 },
  { view: 'tarawih', labelBn: 'তারাবীহ', Icon: MoonStar },
];

export const AppTabBar = memo(function AppTabBar({
  activeView,
  onChangeView,
  compact = false,
}: AppTabBarProps) {
  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className={`flex items-center gap-0.5 rounded-full border transition-colors ${
        compact ? 'h-8 shrink-0 p-0.5' : 'mb-1.5 sm:mb-2 w-full gap-1 p-1'
      }`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-accent-border-soft)',
      }}
    >
      {TAB_ITEMS.map(({ view, labelBn, Icon }) => {
        const isActive = activeView === view;
        return (
          <button
            key={view}
            type="button"
            onClick={() => onChangeView(view)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center justify-center rounded-full font-semibold leading-none transition-colors ${
              compact
                ? 'h-full gap-1 px-2 text-[10.5px]'
                : 'flex-1 gap-1.5 py-1.5 text-[12px]'
            }`}
            style={{
              backgroundColor: isActive ? 'var(--color-cartouche-bg)' : 'transparent',
              color: isActive ? 'var(--color-cartouche-text)' : 'var(--color-text-muted)',
            }}
          >
            <Icon
              className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
              strokeWidth={isActive ? 2.1 : 1.8}
            />
            <span className="whitespace-nowrap">{labelBn}</span>
          </button>
        );
      })}
    </nav>
  );
});
