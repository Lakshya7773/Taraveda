import React, { useState } from 'react';
import {
  ChevronDown,
  Clock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { BirthProfile } from '../../lib/jyotishTypes';
import { BrandMark } from '../BrandMark';
import { SpringBottomSheet } from '../SpringBottomSheet';

interface TopHeaderProps {
  profiles: BirthProfile[];
  activeProfile: BirthProfile;
  lagnaLabel: string;
  lang: 'en' | 'hi';
  onToggleLang: () => void;
  onSelectProfile: (id: string) => void;
  onAddProfile: () => void;
  onDeleteProfile: (id: string) => void;
  onOpenBtr: () => void;
  onOpenVault: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  profiles,
  activeProfile,
  lagnaLabel,
  lang,
  onToggleLang,
  onSelectProfile,
  onAddProfile,
  onDeleteProfile,
  onOpenBtr,
  onOpenVault,
}) => {
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  return (
    <>
      <header
        className="sticky top-0 pt-[calc(var(--safe-top)+0.45rem)] px-[var(--fluid-pad-x)] pb-2 border-b shrink-0 no-print chrome-translucent z-20"
        style={{ borderColor: 'var(--border-card)' }}
      >
        <div className="max-w-2xl mx-auto min-h-[48px] flex items-center justify-between gap-2">
          {/* Left: Brand Emblem + Compact Active Profile Selector Pill */}
          <button
            type="button"
            onClick={() => setProfileSheetOpen(true)}
            className="pressable min-h-[44px] flex items-center gap-2 min-w-0 pr-2.5 pl-1.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'rgba(21, 26, 44, 0.85)',
              borderColor: 'rgba(212, 175, 55, 0.24)',
            }}
            aria-label="Open Profile Vault"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 overflow-hidden bg-[#0E111D] border"
              style={{
                borderColor: 'rgba(212, 175, 55, 0.35)',
                color: '#D4AF37',
              }}
            >
              <BrandMark size={28} />
            </div>
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-xs font-semibold truncate text-[#F5F2EB]">
                  {activeProfile.name}
                </span>
                <span className="text-[11px] text-[#D4AF37] truncate">
                  • {lagnaLabel}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#A9B1C7] shrink-0" strokeWidth={2} aria-hidden="true" />
              </div>
            </div>
          </button>

          {/* Right: Language Toggle Pill (EN / हिं) + Vault/DPDP Status Icon */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="tap-target pressable px-3 rounded-full border text-xs font-semibold flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(21, 26, 44, 0.85)',
                borderColor: 'rgba(212, 175, 55, 0.24)',
                color: '#E8DEC8',
              }}
              aria-label={lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
            >
              {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
            </button>

            <button
              type="button"
              onClick={onOpenVault}
              className="tap-target pressable rounded-full border flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                borderColor: 'rgba(16, 185, 129, 0.28)',
                color: '#10B981',
              }}
              aria-label="Open Sovereign Privacy Vault"
              title="100% On-Device DPDP Vault • Pro Unlocked"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Profile Vault Bottom Sheet */}
      <SpringBottomSheet
        open={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        ariaLabel={lang === 'hi' ? 'प्रोफ़ाइल वॉल्ट' : 'Profile Vault'}
      >
        <div className="space-y-3 pb-2">
          <div>
            <h3 className="font-serif-editorial text-lg font-semibold text-[#F5F2EB]">
              {lang === 'hi' ? 'प्रोफ़ाइल वॉल्ट' : 'Profile Vault'}
            </h3>
            <p className="text-xs text-[#A9B1C7]">
              {lang === 'hi'
                ? 'आपके डिवाइस पर सुरक्षित कुंडलियाँ (अधिकतम 4)'
                : 'Saved family charts stored locally on this device'}
            </p>
          </div>
          <div className="space-y-2">
            {profiles.map((p) => {
              const isAct = p.id === activeProfile.id;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl border"
                  style={{
                    backgroundColor: isAct ? 'rgba(212, 175, 55, 0.12)' : 'rgba(21, 26, 44, 0.72)',
                    borderColor: isAct ? 'rgba(212, 175, 55, 0.45)' : 'rgba(212, 175, 55, 0.14)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProfile(p.id);
                      setProfileSheetOpen(false);
                    }}
                    className="pressable flex-1 min-w-0 text-left flex items-center gap-2.5 min-h-[44px]"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isAct ? 'rgba(212, 175, 55, 0.2)' : 'rgba(255,255,255,0.05)',
                        color: isAct ? '#D4AF37' : '#A9B1C7',
                      }}
                    >
                      <UserCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5F2EB] truncate">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-[#A9B1C7] truncate tabular-nums">
                        {p.dob} • {p.rectifiedTime ?? p.tob} • {p.city.name}
                      </div>
                    </div>
                  </button>

                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(p.id)}
                      className="tap-target pressable rounded-xl border flex items-center justify-center text-[#A9B1C7] hover:text-rose-400"
                      style={{ borderColor: 'rgba(255,255,255,0.08)' }}
                      aria-label={`Remove ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {profiles.length < 4 && (
              <button
                type="button"
                onClick={() => {
                  setProfileSheetOpen(false);
                  onAddProfile();
                }}
                aria-label="Add family chart"
                className="pressable min-h-[46px] px-3 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'rgba(212, 175, 55, 0.14)',
                  borderColor: 'rgba(212, 175, 55, 0.35)',
                  color: '#E8DEC8',
                }}
              >
                <Plus className="w-4 h-4 text-[#D4AF37]" strokeWidth={2} aria-hidden="true" />
                <span>{lang === 'hi' ? 'नई कुंडली जोड़ें' : '+ Add Birth Chart'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setProfileSheetOpen(false);
                onOpenBtr();
              }}
              className="pressable min-h-[46px] px-3 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{
                backgroundColor: 'rgba(21, 26, 44, 0.9)',
                borderColor: 'rgba(212, 175, 55, 0.2)',
                color: '#F5F2EB',
              }}
            >
              <Clock className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.75} aria-hidden="true" />
              <span>{lang === 'hi' ? '31-मिनट समय सुधार' : '31-Min Rectification'}</span>
            </button>
          </div>
        </div>
      </SpringBottomSheet>
    </>
  );
};
