import { memo, useEffect, useMemo, useState } from 'react';
import { X, Search, ArrowUpRight } from 'lucide-react';
import type { MushafIndexManifest } from '../types/mushaf';
import { formatPageInPara, formatParaPage, toBengaliDigits } from '../utils/numerals';

interface QuickJumpModalProps {
  isOpen: boolean;
  onClose: () => void;
  manifest: MushafIndexManifest;
  currentOnlinePage: number;
  currentPara: number;
  currentPageInPara: number;
  currentPageInParaLabel?: string;
  onJumpToOnlinePage: (onlinePage: number) => void;
}

type JumpTab = 'para' | 'surah' | 'page';

export const QuickJumpModal = memo(function QuickJumpModal({
  isOpen,
  onClose,
  manifest,
  currentOnlinePage,
  currentPara,
  currentPageInPara,
  currentPageInParaLabel,
  onJumpToOnlinePage,
}: QuickJumpModalProps) {
  const [tab, setTab] = useState<JumpTab>('para');
  const [selectedPara, setSelectedPara] = useState<number>(currentPara);
  const [surahQuery, setSurahQuery] = useState('');
  const [pageInputType, setPageInputType] = useState<'print' | 'online'>('print');
  const [pageNumberInput, setPageNumberInput] = useState('');
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPara(currentPara);
    setPageError(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, currentPara, currentPageInPara, onClose]);

  const selectedParaInfo = manifest.paras[selectedPara - 1] ?? manifest.paras[0];

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return manifest.surahs;
    return manifest.surahs.filter(
      (s) =>
        s.bengaliName.toLowerCase().includes(q) ||
        s.arabicName.includes(q) ||
        String(s.number).includes(q) ||
        toBengaliDigits(s.number).includes(q),
    );
  }, [manifest.surahs, surahQuery]);

  if (!isOpen) return null;

  const handleOnlineJump = (onlinePage: number) => {
    const parsed = Math.floor(Number(onlinePage));
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(1, Math.min(manifest.totalPages, parsed));
    onJumpToOnlinePage(clamped);
    onClose();
  };

  const handleDirectPageSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = pageNumberInput
      .trim()
      .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    const num = Number.parseInt(normalized, 10);
    if (!Number.isFinite(num) || Number.isNaN(num)) {
      setPageError('সঠিক পৃষ্ঠা নম্বর লিখুন');
      return;
    }

    if (pageInputType === 'print') {
      const found = manifest.pages.find((p) => Number(p.printPage) === num);
      if (!found) {
        setPageError('মুদ্রিত পৃষ্ঠা ২ থেকে ৬১১-এর মধ্যে হতে হবে');
        return;
      }
      handleOnlineJump(found.onlinePage);
      return;
    }

    if (num < 1 || num > manifest.totalPages) {
      setPageError(`অনলাইন পৃষ্ঠা ১ থেকে ${toBengaliDigits(manifest.totalPages)}-এর মধ্যে হতে হবে`);
      return;
    }
    handleOnlineJump(num);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-jump-title"
    >
      <div
        className="sheet-enter flex max-h-[86vh] w-full max-w-[440px] flex-col rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border)',
          color: 'var(--color-text)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="quick-jump-title" className="text-[15.5px] font-bold">
              দ্রুত যান
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              বর্তমান: {formatParaPage(currentPara, currentPageInPara, currentPageInParaLabel)} (অনলাইন {toBengaliDigits(currentOnlinePage)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Tabs */}
        <div
          className="mt-3 grid grid-cols-3 gap-1 rounded-full border p-1"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-accent-border-soft)',
          }}
        >
          {(
            [
              { id: 'para' as const, label: 'পারা ও পৃষ্ঠা' },
              { id: 'surah' as const, label: 'সূরা (১১৪)' },
              { id: 'page' as const, label: 'পৃষ্ঠা নম্বর' },
            ]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setPageError(null);
                }}
                className="rounded-full py-1.5 text-[11.5px] font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--color-cartouche-bg)' : 'transparent',
                  color: active ? 'var(--color-cartouche-text)' : 'var(--color-text-muted)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab Bodies */}
        <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
          {tab === 'para' ? (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[11.5px] font-semibold" style={{ color: 'var(--color-text-muted)' }}>
                  পারা নির্বাচন করুন (১–৩০)
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {manifest.paras.map((info) => {
                    const isSelected = selectedPara === info.para;
                    return (
                      <button
                        key={info.para}
                        type="button"
                        onClick={() => {
                          setSelectedPara(info.para);
                        }}
                        className="rounded-lg border py-1.5 text-[12px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--color-cartouche-bg)'
                            : 'var(--color-surface-subtle)',
                          borderColor: isSelected
                            ? 'var(--color-cartouche-bg)'
                            : 'var(--color-accent-border-soft)',
                          color: isSelected ? 'var(--color-cartouche-text)' : 'var(--color-text)',
                        }}
                      >
                        {toBengaliDigits(info.para)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
                  <span className="font-semibold">
                    পারা {toBengaliDigits(selectedPara)}-এর পৃষ্ঠা
                  </span>
                  <span>মোট {toBengaliDigits(selectedParaInfo.pageCount)} পৃষ্ঠা</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: selectedParaInfo.pageCount }, (_, i) => {
                    const onlinePage = Number(selectedParaInfo.startOnlinePage) + i;
                    const summary = manifest.pages[onlinePage - 1];
                    const pg = summary?.pageInPara ?? i + 1;
                    const pgLabel = formatPageInPara(pg, summary?.pageInParaLabel);
                    const isCur = onlinePage === currentOnlinePage;
                    return (
                      <button
                        key={onlinePage}
                        type="button"
                        onClick={() => handleOnlineJump(onlinePage)}
                        className={`rounded-lg border px-1 py-2 font-semibold tabular-nums transition-transform active:scale-95 ${
                          pg <= 0 ? 'text-[9.5px] leading-tight' : 'text-[11.5px]'
                        }`}
                        style={{
                          backgroundColor: isCur
                            ? 'var(--color-accent-soft)'
                            : 'var(--color-surface-subtle)',
                          borderColor: isCur
                            ? 'var(--color-accent)'
                            : 'var(--color-accent-border-soft)',
                          color: isCur ? 'var(--color-accent)' : 'var(--color-text)',
                        }}
                      >
                        {pgLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'surah' ? (
            <div className="space-y-2.5">
              <div
                className="flex items-center gap-2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-accent-border-soft)',
                }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="text"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder="সূরার নাম বা নম্বর খুঁজুন..."
                  className="w-full bg-transparent text-[12.5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C7A]"
                  style={{ color: 'var(--color-text)' }}
                />
              </div>

              <div className="space-y-1.5">
                {filteredSurahs.map((surah) => {
                  const summary = manifest.pages[surah.startOnlinePage - 1];
                  return (
                    <button
                      key={surah.number}
                      type="button"
                      onClick={() => handleOnlineJump(surah.startOnlinePage)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderColor: 'var(--color-accent-border-soft)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--color-accent-soft)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          {toBengaliDigits(surah.number)}
                        </span>
                        <div>
                          <div className="text-[12.5px] font-semibold leading-tight">
                            {surah.bengaliName}
                          </div>
                          <div className="text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                            {surah.revelationType === 'مكية' ? 'মক্কী' : 'মাদানী'} ·{' '}
                            {toBengaliDigits(surah.ayahCount)} আয়াত ·{' '}
                            {formatParaPage(
                              summary?.para ?? 1,
                              summary?.pageInPara ?? 1,
                              summary?.pageInParaLabel,
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className="arabic-script text-[16px] font-bold"
                        style={{ color: 'var(--color-accent)' }}
                        dir="rtl"
                      >
                        {surah.arabicName.replace('سُورَةُ ', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleDirectPageSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPageInputType('print');
                    setPageError(null);
                  }}
                  className="rounded-xl border py-2 text-[12px] font-semibold"
                  style={{
                    backgroundColor:
                      pageInputType === 'print'
                        ? 'var(--color-accent-soft)'
                        : 'var(--color-surface-subtle)',
                    borderColor:
                      pageInputType === 'print'
                        ? 'var(--color-accent)'
                        : 'var(--color-accent-border-soft)',
                    color:
                      pageInputType === 'print' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  }}
                >
                  মুদ্রিত পৃষ্ঠা (২–৬১১)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPageInputType('online');
                    setPageError(null);
                  }}
                  className="rounded-xl border py-2 text-[12px] font-semibold"
                  style={{
                    backgroundColor:
                      pageInputType === 'online'
                        ? 'var(--color-accent-soft)'
                        : 'var(--color-surface-subtle)',
                    borderColor:
                      pageInputType === 'online'
                        ? 'var(--color-accent)'
                        : 'var(--color-accent-border-soft)',
                    color:
                      pageInputType === 'online' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  }}
                >
                  অনলাইন পৃষ্ঠা (১–৬১০)
                </button>
              </div>

              <input
                type="text"
                inputMode="numeric"
                value={pageNumberInput}
                onChange={(e) => {
                  setPageNumberInput(e.target.value);
                  setPageError(null);
                }}
                placeholder={
                  pageInputType === 'print'
                    ? 'যেমন: ৫২৪ বা 524'
                    : 'যেমন: ৫২৩ বা 523'
                }
                className="w-full rounded-xl border px-3.5 py-2.5 text-center text-[15px] font-semibold tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C7A]"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-accent-border)',
                  color: 'var(--color-text)',
                }}
              />

              {pageError ? (
                <p className="text-center text-[11.5px] font-medium text-rose-600">
                  {pageError}
                </p>
              ) : null}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-semibold"
                style={{
                  backgroundColor: 'var(--color-cartouche-bg)',
                  color: 'var(--color-cartouche-text)',
                }}
              >
                <span>পৃষ্ঠায় যান</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
});
