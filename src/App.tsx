import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  MessageSquare,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { BirthProfile, ChartConfig } from './lib/jyotishTypes';
import { computeKundliChart } from './lib/jyotishEngine';
import {
  deleteProfile,
  getActiveProfileId,
  getChartConfigPref,
  getChartStylePref,
  getThemePref,
  loadProfiles,
  saveProfile,
  setActiveProfileId,
  setChartConfigPref,
  setChartStylePref,
  setThemePref,
} from './lib/storage';
import { IntakeFlow } from './components/IntakeFlow';
import { TodayTab } from './components/TodayTab';
import { KundliTab, type KundliSubTab } from './components/KundliTab';
import { RishiTab } from './components/RishiTab';
import { TimelineCalendarView } from './components/TimelineCalendarView';
import { Rishi1TraceDrawer } from './components/rishi1/Rishi1TraceDrawer';
import { SpringBottomSheet } from './components/SpringBottomSheet';
import { BrandMark } from './components/BrandMark';
import { evaluateRishi1PlaybookClient } from './lib/rishi1Playbook';
import { purgeAllSovereignData } from './lib/offlineCache';

type MainTab = 'today' | 'kundli' | 'timeline' | 'rishi';

export const App: React.FC = () => {
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(() => getActiveProfileId());
  const [showIntake, setShowIntake] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getThemePref());
  const [chartStyle, setChartStyle] = useState<'north' | 'south'>(() => getChartStylePref());
  const [config, setConfig] = useState<ChartConfig>(() => getChartConfigPref());
  const [rishiPrefill, setRishiPrefill] = useState<string | null>(null);
  const [kundliInitialSubTab, setKundliInitialSubTab] = useState<KundliSubTab | null>(null);
  const [traceDrawerOpen, setTraceDrawerOpen] = useState(false);
  const [traceLang, setTraceLang] = useState<'en' | 'hinglish' | 'hi'>('en');
  const [highlightedHouse, setHighlightedHouse] = useState<number | null>(null);
  const [vaultDrawerOpen, setVaultDrawerOpen] = useState(false);
  const [purgeReceipt, setPurgeReceipt] = useState<{ erasedAtLocal: string } | null>(null);

  useEffect(() => {
    loadProfiles().then((list) => {
      setProfiles(list);
      if (list.length > 0 && (!activeId || !list.some((p) => p.id === activeId))) {
        setActiveId(list[0].id);
        setActiveProfileId(list[0].id);
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    setThemePref(theme);
  }, [theme]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null,
    [profiles, activeId]
  );

  const chart = useMemo(() => {
    if (!activeProfile) return null;
    return computeKundliChart(activeProfile, config);
  }, [activeProfile, config]);

  const rishi1Packet = useMemo(() => {
    if (!chart) return null;
    return evaluateRishi1PlaybookClient(chart, traceLang);
  }, [chart, traceLang]);

  const openRishiTrace = (lang: 'en' | 'hinglish' | 'hi' = 'en') => {
    setTraceLang(lang);
    setTraceDrawerOpen(true);
  };

  const handleAddProfile = async (profile: BirthProfile) => {
    const next = await saveProfile(profile);
    setProfiles(next);
    setActiveId(profile.id);
    setActiveProfileId(profile.id);
    setShowIntake(false);
    setActiveTab('kundli');
  };

  const handleDeleteProfile = async (id: string) => {
    const next = await deleteProfile(id);
    setProfiles(next);
    const nextActive = next[0]?.id ?? null;
    setActiveId(nextActive);
    setActiveProfileId(nextActive);
  };

  const handleLockRectifiedTime = async (time: string, reason: string) => {
    if (!activeProfile) return;
    const updated: BirthProfile = {
      ...activeProfile,
      rectifiedTime: time,
      rectifiedReason: reason,
    };
    const next = await saveProfile(updated);
    setProfiles(next);
  };

  if (!loaded) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <BrandMark size={28} className="animate-pulse" />
      </div>
    );
  }

  if (showIntake || !activeProfile || !chart) {
    return (
      <div className="min-h-[100dvh] overflow-y-auto pt-[calc(var(--safe-top)+0.75rem)] pb-[calc(var(--safe-bottom)+1.5rem)] px-[var(--fluid-pad-x)]">
        <IntakeFlow
          existingCount={profiles.length}
          onComplete={handleAddProfile}
          onCancel={profiles.length > 0 ? () => setShowIntake(false) : undefined}
        />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Top Translucent App Bar */}
      <header
        className="sticky top-0 pt-[calc(var(--safe-top)+0.75rem)] px-[var(--fluid-pad-x)] pb-2.5 border-b shrink-0 no-print chrome-translucent z-20"
        style={{ borderColor: 'var(--border-card)' }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-saffron-soft)', color: 'var(--accent-saffron)' }}
            >
              <BrandMark size={20} />
            </div>
            <div className="min-w-0">
              <div className="font-serif-editorial text-lg font-semibold leading-none truncate">
                TaraVeda
              </div>
              <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {activeProfile.name} • {chart.lagna.rashiName.split(' ')[0]} Lagna
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPurgeReceipt(null);
                setVaultDrawerOpen(true);
              }}
              className="tap-target pressable px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{
                borderColor: 'var(--border-card)',
                backgroundColor: 'var(--accent-sage-soft)',
                color: 'var(--accent-sage)',
              }}
              aria-label="Open Sovereign Privacy Vault"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Vault</span>
            </button>
            {profiles.length < 4 && (
              <button
                type="button"
                onClick={() => setShowIntake(true)}
                className="tap-target pressable px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
                style={{ borderColor: 'var(--border-card)', color: 'var(--text-primary)' }}
                aria-label="Add family chart"
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Add</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="tap-target pressable rounded-xl border flex items-center justify-center"
              style={{ borderColor: 'var(--border-card)', color: 'var(--text-primary)' }}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Household Profile Switcher (up to 4) */}
        {profiles.length > 0 && (
          <div className="max-w-2xl mx-auto flex items-center gap-1.5 overflow-x-auto mt-2 pb-0.5">
            {profiles.map((p) => {
              const isAct = p.id === activeProfile.id;
              return (
                <div
                  key={p.id}
                  className="flex items-center rounded-full border shrink-0 overflow-hidden"
                  style={{
                    backgroundColor: isAct ? 'var(--accent-saffron-soft)' : 'var(--bg-card)',
                    borderColor: isAct ? 'var(--accent-saffron)' : 'var(--border-card)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(p.id);
                      setActiveProfileId(p.id);
                    }}
                    aria-pressed={isAct}
                    className="pressable px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 min-h-[44px]"
                    style={{ color: isAct ? 'var(--accent-saffron)' : 'var(--text-primary)' }}
                  >
                    <UserCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {p.name}
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteProfile(p.id)}
                      className="pressable pr-3 pl-2 py-1.5 text-xs opacity-60 hover:opacity-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
                      aria-label={`Remove ${p.name}`}
                    >
                      <Trash2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-[var(--fluid-pad-x)] pt-3 pb-[calc(var(--safe-bottom)+5.5rem)]">
        <div className="max-w-2xl mx-auto min-w-0">
          {activeTab === 'today' && (
            <TodayTab
              profile={activeProfile}
              chart={chart}
              rishi1Packet={rishi1Packet!}
              onOpenTrace={() => openRishiTrace('en')}
              onAskRishi={() => setActiveTab('rishi')}
              onCalibrateBirthTime={() => {
                setKundliInitialSubTab('btr');
                setActiveTab('kundli');
              }}
            />
          )}
          {activeTab === 'kundli' && (
            <KundliTab
              profile={activeProfile}
              chart={chart}
              chartStyle={chartStyle}
              onChartStyleChange={(st) => {
                setChartStyle(st);
                setChartStylePref(st);
              }}
              config={config}
              onConfigChange={(cfg) => {
                setConfig(cfg);
                setChartConfigPref(cfg);
              }}
              onLockRectifiedTime={handleLockRectifiedTime}
              onAskRishiAboutHouse={(houseNumber) => {
                setRishiPrefill(`Explain House ${houseNumber} in my birth chart.`);
                setActiveTab('rishi');
              }}
              initialSubTab={kundliInitialSubTab}
              onConsumeInitialSubTab={() => setKundliInitialSubTab(null)}
              highlightedHouse={highlightedHouse}
            />
          )}
          {activeTab === 'timeline' && (
            <TimelineCalendarView
              profile={activeProfile}
              chart={chart}
              onOpenTrace={(l) => openRishiTrace(l)}
            />
          )}
          {activeTab === 'rishi' && (
            <RishiTab
              profile={activeProfile}
              profiles={profiles}
              config={config}
              chart={chart}
              onOpenTrace={(l) => openRishiTrace(l)}
              prefillQuery={rishiPrefill}
              onConsumePrefill={() => setRishiPrefill(null)}
            />
          )}
        </div>
      </main>

      {/* Bottom Translucent Navigation Bar */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-0 inset-x-0 border-t px-2 pt-1.5 pb-[calc(var(--safe-bottom)+0.375rem)] shrink-0 no-print chrome-translucent z-20"
        style={{ borderColor: 'var(--border-card)' }}
      >
        <div className="w-[min(92vw,420px)] mx-auto grid grid-cols-4 gap-1">
          {(
            [
              { id: 'today', label: 'Today', icon: Sun },
              { id: 'kundli', label: 'Kundli', icon: Compass },
              { id: 'timeline', label: 'Timeline', icon: Calendar },
              { id: 'rishi', label: 'Rishi-1', icon: MessageSquare },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className="tap-target pressable min-w-0 flex flex-col items-center justify-center py-1 px-1 rounded-xl"
                style={{
                  color: active ? 'var(--accent-saffron)' : 'var(--text-secondary)',
                  backgroundColor: active ? 'var(--accent-saffron-soft)' : 'transparent',
                }}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                <span className="max-w-full truncate text-[var(--text-micro)] font-semibold mt-0.5 tracking-wide">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {rishi1Packet && (
        <Rishi1TraceDrawer
          open={traceDrawerOpen}
          onClose={() => setTraceDrawerOpen(false)}
          packet={rishi1Packet}
          onInspectHouseInKundli={(houseNum) => {
            setHighlightedHouse(houseNum);
            setActiveTab('kundli');
          }}
        />
      )}

      <SpringBottomSheet
        open={vaultDrawerOpen}
        onClose={() => setVaultDrawerOpen(false)}
        ariaLabel="100% On-Device Sovereign Vault"
      >
        <div className="space-y-4 pb-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-serif-editorial text-lg font-semibold leading-tight">
                100% On-Device Sovereign Vault
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Zero servers • Zero trackers • Zero network transmission (DPDP 2023)
              </p>
            </div>
          </div>

          <div
            className="rounded-2xl p-4 border text-xs space-y-1.5 leading-relaxed"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}
          >
            <p>
              All {profiles.length} household birth {profiles.length === 1 ? 'profile' : 'profiles'}, rectified birth times, and Rishi-1 conversations stay strictly inside your phone&apos;s local IndexedDB &amp; storage.
            </p>
            <p>
              All features — JPL DE440 Kundli, D1–D60 Vargas, Shadbala, 36-point Gun Milan, BTR Solver, Calendar Timeline, and offline voice — are unlocked with zero paywalls.
            </p>
          </div>

          {purgeReceipt ? (
            <div
              className="rounded-2xl p-4 border text-xs space-y-2"
              style={{
                backgroundColor: 'var(--accent-sage-soft)',
                borderColor: 'var(--accent-sage)',
                color: 'var(--text-primary)',
              }}
            >
              <div className="font-bold" style={{ color: 'var(--accent-sage)' }}>
                Permanent Local Erasure Confirmed
              </div>
              <p>
                All birth profiles, IndexedDB stores, localStorage keys, and cached assets were permanently wiped at{' '}
                <span className="font-semibold tabular-nums">{purgeReceipt.erasedAtLocal}</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setVaultDrawerOpen(false);
                  setProfiles([]);
                  setActiveId(null);
                }}
                className="tap-target pressable w-full py-2.5 rounded-xl font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-sage)' }}
              >
                Start Fresh
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const receipt = await purgeAllSovereignData();
                setPurgeReceipt({ erasedAtLocal: receipt.erasedAtLocal });
              }}
              className="tap-target pressable w-full py-3 rounded-2xl border font-semibold text-xs flex items-center justify-center gap-2"
              style={{
                backgroundColor: 'var(--accent-kumkum-soft)',
                borderColor: 'var(--accent-kumkum)',
                color: 'var(--accent-kumkum)',
              }}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              PURGE — 1-Tap Permanent Device Erase
            </button>
          )}
        </div>
      </SpringBottomSheet>
    </div>
  );
};
export default App;
