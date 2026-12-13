import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  Boxes,
  Clock,
  Cpu,
  ExternalLink,
  Flame,
  KeyRound,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Moon,
  Network,
  PackageCheck,
  Plane,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Tag,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import type { AdkTrace, EcosystemState } from '../types';

export type StageTheme = 'light' | 'dark';
export type ConsoleTab = 'ops' | 'supply_chain' | 'architecture';

interface SystemsConsoleProps {
  state: EcosystemState;
  wsConnected: boolean;
  adcValid: boolean | null;
  onRecheckAuth: () => Promise<void>;
  theme: StageTheme;
  onToggleTheme: (next: StageTheme) => void;
  onSwitchPersona: (id: 'rohan' | 'priya' | 'vikram') => Promise<void>;
  onTriggerSignal: (signalType: string) => Promise<void>;
  onTriggerSupplyChain: (eventType: string, targetId?: string) => Promise<void>;
  onTriggerTerminalOps: (action: 'simulate_congestion' | 'execute_playbook') => Promise<void>;
  onReset: () => Promise<void>;
  onToggleMobileOnly: () => void;
}

const AGENT_BADGE_DARK: Record<string, string> = {
  cymbal_concierge_orchestrator: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  airport_ops_dwell_agent: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  concierge_lounge_agent: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40',
  dutyfree_dining_agent: 'bg-pink-500/20 text-pink-200 border-pink-400/40',
  rewards_payments_agent: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  supply_chain_offers_agent: 'bg-teal-500/20 text-teal-200 border-teal-400/40',
  terminal_ops_playbook_agent: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  cymbal_live_voice_concierge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  system_bus: 'bg-slate-600/30 text-slate-300 border-slate-500/40',
};

const AGENT_BADGE_LIGHT: Record<string, string> = {
  cymbal_concierge_orchestrator: 'bg-purple-50 text-[#75479C] border-purple-200',
  airport_ops_dwell_agent: 'bg-sky-50 text-[#0B74B0] border-sky-200',
  concierge_lounge_agent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  dutyfree_dining_agent: 'bg-pink-50 text-[#BD3861] border-pink-200',
  rewards_payments_agent: 'bg-amber-50 text-amber-800 border-amber-200',
  supply_chain_offers_agent: 'bg-teal-50 text-teal-700 border-teal-200',
  terminal_ops_playbook_agent: 'bg-rose-50 text-rose-700 border-rose-200',
  cymbal_live_voice_concierge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  system_bus: 'bg-slate-100 text-slate-700 border-slate-200',
};

const POLICY_BADGE_DARK: Record<string, string> = {
  AUTO_READ: 'bg-slate-800 text-slate-300',
  AGENT_DELEGATION: 'bg-indigo-500/20 text-indigo-200',
  AWAITING_USER_APPROVAL: 'bg-amber-500/25 text-amber-200',
  USER_APPROVED: 'bg-emerald-500/25 text-emerald-200',
  LIVE_AUDIO: 'bg-pink-500/25 text-pink-200',
  DRAFT_STATE: 'bg-sky-500/20 text-sky-200',
};

const POLICY_BADGE_LIGHT: Record<string, string> = {
  AUTO_READ: 'bg-slate-100 text-slate-600',
  AGENT_DELEGATION: 'bg-indigo-50 text-indigo-700',
  AWAITING_USER_APPROVAL: 'bg-amber-100 text-amber-800',
  USER_APPROVED: 'bg-emerald-100 text-emerald-800',
  LIVE_AUDIO: 'bg-pink-100 text-pink-800',
  DRAFT_STATE: 'bg-sky-100 text-sky-800',
};

export const SystemsConsole: React.FC<SystemsConsoleProps> = ({
  state,
  wsConnected,
  adcValid,
  onRecheckAuth,
  theme,
  onToggleTheme,
  onSwitchPersona,
  onTriggerSignal,
  onTriggerSupplyChain,
  onTriggerTerminalOps,
  onReset,
  onToggleMobileOnly,
}) => {
  const [activeConsoleTab, setActiveConsoleTab] = useState<ConsoleTab>('ops');
  const [archExpanded, setArchExpanded] = useState(false);
  const [archZoom, setArchZoom] = useState(1);
  const [triggering, setTriggering] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);

  const { persona, flight, systems, traces, system_pulse, supply_chain, terminal_ops } = state;
  const isLight = theme === 'light';

  const cardSurface = isLight
    ? 'bg-white/95 border border-slate-200/90 shadow-xs text-slate-900'
    : 'bg-slate-900/90 border border-slate-800 text-slate-100';

  const subSurface = isLight
    ? 'bg-slate-50 border border-slate-200/80'
    : 'bg-slate-950/80 border border-slate-800/80';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const primaryText = isLight ? 'text-slate-900' : 'text-white';
  const bodyText = isLight ? 'text-slate-700' : 'text-slate-200';
  const btnNeutral = isLight
    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
    : 'bg-slate-800 hover:bg-slate-700 text-slate-200';

  const fireSignal = async (sig: string) => {
    setTriggering(sig);
    try {
      await onTriggerSignal(sig);
    } finally {
      setTimeout(() => setTriggering(null), 350);
    }
  };

  const fireSupplyChain = async (evt: string, targetId?: string) => {
    setTriggering(evt);
    try {
      await onTriggerSupplyChain(evt, targetId);
    } finally {
      setTimeout(() => setTriggering(null), 350);
    }
  };

  const fireTerminalOps = async (act: 'simulate_congestion' | 'execute_playbook') => {
    setTriggering(act);
    try {
      await onTriggerTerminalOps(act);
    } finally {
      setTimeout(() => setTriggering(null), 350);
    }
  };

  const handleRecheck = async () => {
    setCheckingAuth(true);
    try {
      await onRecheckAuth();
    } finally {
      setCheckingAuth(false);
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col gap-3 overflow-y-auto no-scrollbar pr-1">
      {/* Top Executive Control Strip */}
      <div className={`${cardSurface} rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl cymbal-gradient flex items-center justify-center shadow-md shadow-purple-900/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className={`text-sm font-extrabold tracking-tight ${primaryText}`}>
                Cymbal Airports Live Ecosystem & Gemini Agent Console
              </h1>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  wsConnected
                    ? isLight
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : isLight
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                {wsConnected ? 'LIVE SYNC' : 'RECONNECTING'}
              </span>
            </div>
            <p className={`text-[11px] ${mutedText}`}>
              Powered by Google Gemini Multi-Agent Orchestration & Gemini Live Voice
            </p>
          </div>
        </div>

        {/* Persona Switcher + Theme Toggle + Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`p-1 rounded-xl border flex items-center gap-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}
          >
            {(
              [
                { id: 'rohan', label: '1. Rohan · Pass Scan (AI 131)' },
                { id: 'vikram', label: '2. Vikram · En Route + WA (6E 512)' },
                { id: 'priya', label: '3. Priya · Voice & Assist (EK 507)' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => void onSwitchPersona(p.id)}
                className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  persona.id === p.id
                    ? 'cymbal-gradient text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Light / Dark Mode Switch */}
          <div
            className={`p-1 rounded-xl border flex items-center gap-0.5 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}
            title="Switch Stage & Systems Console Theme"
          >
            <button
              onClick={() => onToggleTheme('light')}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                isLight ? 'bg-white text-amber-600 shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
            <button
              onClick={() => onToggleTheme('dark')}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                !isLight ? 'bg-slate-800 text-sky-300 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
          </div>

          <button
            onClick={onToggleMobileOnly}
            className={`text-[11px] font-semibold px-2.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${btnNeutral}`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Mobile Only
          </button>

          <button
            onClick={() => void onReset()}
            className={`text-[11px] font-semibold px-2.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${btnNeutral}`}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Vertex AI ADC Expiration Notice (Only appears if ADC token expired) */}
      {adcValid === false && (
        <div
          className={`rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 ${
            isLight
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-amber-500/15 border-amber-500/40 text-amber-100'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs">
            <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Google Gemini Re-auth Needed:</strong> Run{' '}
              <code className="font-mono px-1.5 py-0.5 rounded bg-black/10 font-bold">
                gcloud auth application-default login
              </code>{' '}
              in your terminal to re-enable live Gemini Chat, Vision & Voice. (Signal & Supply Chain demos work immediately.)
            </span>
          </div>
          <button
            onClick={() => void handleRecheck()}
            disabled={checkingAuth}
            className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${checkingAuth ? 'animate-spin' : ''}`} /> Re-check
          </button>
        </div>
      )}

      {/* Clean 3-Screen Tab Switcher */}
      <div
        className={`p-1.5 rounded-2xl border grid grid-cols-3 gap-1.5 ${
          isLight ? 'bg-white/85 border-slate-200/90 shadow-2xs' : 'bg-slate-900/90 border-slate-800'
        }`}
      >
        <button
          onClick={() => setActiveConsoleTab('ops')}
          className={`py-2.5 px-2.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeConsoleTab === 'ops'
              ? 'cymbal-gradient text-white shadow-sm'
              : isLight
              ? 'text-slate-600 hover:bg-slate-100'
              : 'text-slate-400 hover:bg-slate-800/70'
          }`}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Screen 1: Airport Ops & Gemini Trace</span>
        </button>
        <button
          onClick={() => setActiveConsoleTab('supply_chain')}
          className={`py-2.5 px-2.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeConsoleTab === 'supply_chain'
              ? 'cymbal-gradient text-white shadow-sm'
              : isLight
              ? 'text-slate-600 hover:bg-slate-100'
              : 'text-slate-400 hover:bg-slate-800/70'
          }`}
        >
          <Boxes className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Screen 2: Ops, Sentiment & Supply</span>
          {(supply_chain.active_offers.length > 0 || terminal_ops.playbook_status !== 'IDLE') && (
            <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0">
              {supply_chain.active_offers.length + (terminal_ops.playbook_status !== 'IDLE' ? 1 : 0)}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveConsoleTab('architecture')}
          className={`py-2.5 px-2.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeConsoleTab === 'architecture'
              ? 'cymbal-gradient text-white shadow-sm'
              : isLight
              ? 'text-slate-600 hover:bg-slate-100'
              : 'text-slate-400 hover:bg-slate-800/70'
          }`}
        >
          <Network className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Screen 3: System Architecture</span>
        </button>
      </div>

      {/* ================= SCREEN 1: AIRPORT OPS SIGNALS & GOOGLE ADK TRACE ================= */}
      {activeConsoleTab === 'ops' && (
        <>
          {/* AODB & Live Terminal Signal Injector */}
          <div
            key={`aodb-${system_pulse.aodb || '0'}`}
            className={`${cardSurface} rounded-2xl p-4 transition-colors ${
              system_pulse.aodb ? 'animate-system-pulse' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Radio className={`w-4 h-4 ${isLight ? 'text-[#0B74B0]' : 'text-sky-400'}`} />
                <span className={`text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#0B74B0]' : 'text-sky-300'}`}>
                  Flight & Terminal Operations Signals (Inject Live Events)
                </span>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                  systems.aodb.status === 'DISRUPTION_ACTIVE' || systems.aodb.status === 'QUEUE_SURGE'
                    ? isLight
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : isLight
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}
              >
                FLIGHT OPS: {systems.aodb.status}
              </span>
            </div>

            {/* Live Telemetry Bar — Mobbin Stripe / Braintrust Clean Metric Tiles */}
            <div className="grid grid-cols-4 gap-2.5 mb-3">
              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Active Flight</div>
                <div className={`text-xs font-bold ${primaryText} flex items-center gap-1.5 mt-1`}>
                  <Plane className="w-3.5 h-3.5 text-[#635BFF]" />
                  <span>{flight.flight_number}</span>
                  <span className={`font-normal ${mutedText}`}>({flight.origin}→{flight.destination})</span>
                </div>
              </div>
              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Gate & Status</div>
                <div className={`text-xs font-bold ${primaryText} mt-1 flex items-center gap-1.5`}>
                  <span>{flight.gate}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      flight.delay_mins > 0
                        ? isLight
                          ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                          : 'bg-amber-500/20 text-amber-300'
                        : isLight
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {flight.delay_mins > 0 ? `+${flight.delay_mins}m` : flight.status}
                  </span>
                </div>
              </div>
              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Security Queue</div>
                <div className={`text-xs font-bold mt-1 flex items-center gap-1.5 ${primaryText}`}>
                  <span className={flight.security_wait_mins >= 30 ? 'text-rose-600' : ''}>
                    {flight.security_wait_mins}m Std
                  </span>
                  <span className={mutedText}>·</span>
                  <span className="text-emerald-600 font-semibold">{flight.digiyatra_wait_mins}m Biometric</span>
                </div>
              </div>
              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Passenger Dwell</div>
                <div className="text-xs font-extrabold mt-1 text-[#635BFF] tabular-nums">
                  {flight.dwell_time_mins} mins remaining
                </div>
              </div>
            </div>

            {/* 4 Clean Mobbin-Inspired Action Cards (Crisp Monochrome Surfaces + Tinted Icon Medallions) */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
              <button
                onClick={() => void fireSignal('flight_delay')}
                disabled={triggering !== null}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                  isLight
                    ? 'bg-white hover:bg-slate-50/90 border-slate-200 hover:border-[#635BFF]/50 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                    : 'bg-slate-950/70 hover:bg-slate-900 border-slate-800 hover:border-[#635BFF]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      isLight ? 'bg-amber-50 text-amber-600 border border-amber-200/70' : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded ${isLight ? 'bg-slate-100 text-slate-500 group-hover:bg-[#635BFF] group-hover:text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-[#635BFF] group-hover:text-white'} transition-colors`}>
                    INJECT →
                  </span>
                </div>
                <div className={`text-[11px] font-bold ${primaryText}`}>Terminal Delay Signal</div>
                <div className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  +90m delay & Gate→72 · Auto-builds 1-Tap Recovery
                </div>
              </button>

              <button
                onClick={() => void fireSignal('security_spike')}
                disabled={triggering !== null}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                  isLight
                    ? 'bg-white hover:bg-slate-50/90 border-slate-200 hover:border-[#635BFF]/50 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                    : 'bg-slate-950/70 hover:bg-slate-900 border-slate-800 hover:border-[#635BFF]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      isLight ? 'bg-rose-50 text-rose-600 border border-rose-200/70' : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded ${isLight ? 'bg-slate-100 text-slate-500 group-hover:bg-[#635BFF] group-hover:text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-[#635BFF] group-hover:text-white'} transition-colors`}>
                    INJECT →
                  </span>
                </div>
                <div className={`text-[11px] font-bold ${primaryText}`}>Security Queue Spike</div>
                <div className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  Surge wait to 38m · Priority Fast-Track + Gate Coffee
                </div>
              </button>

              <button
                onClick={() => void fireSignal('family_cart_add')}
                disabled={triggering !== null}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                  isLight
                    ? 'bg-white hover:bg-slate-50/90 border-slate-200 hover:border-[#635BFF]/50 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                    : 'bg-slate-950/70 hover:bg-slate-900 border-slate-800 hover:border-[#635BFF]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      isLight ? 'bg-purple-50 text-[#75479C] border border-purple-200/70' : 'bg-purple-500/15 text-purple-300'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded ${isLight ? 'bg-slate-100 text-slate-500 group-hover:bg-[#635BFF] group-hover:text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-[#635BFF] group-hover:text-white'} transition-colors`}>
                    INJECT →
                  </span>
                </div>
                <div className={`text-[11px] font-bold ${primaryText}`}>Family Share-Cart Add</div>
                <div className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  Relative adds Swiss Pralines · Checks ₹50k customs
                </div>
              </button>

              <button
                onClick={() => void fireSignal('boarding_alert')}
                disabled={triggering !== null}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                  isLight
                    ? 'bg-white hover:bg-slate-50/90 border-slate-200 hover:border-[#635BFF]/50 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                    : 'bg-slate-950/70 hover:bg-slate-900 border-slate-800 hover:border-[#635BFF]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      isLight ? 'bg-sky-50 text-[#0B74B0] border border-sky-200/70' : 'bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    <BellRing className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded ${isLight ? 'bg-slate-100 text-slate-500 group-hover:bg-[#635BFF] group-hover:text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-[#635BFF] group-hover:text-white'} transition-colors`}>
                    INJECT →
                  </span>
                </div>
                <div className={`text-[11px] font-bold ${primaryText}`}>Boarding Walk Call</div>
                <div className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  Gate walk alert + Indoor Map & Duty-Free waypoint
                </div>
              </button>
            </div>

            {/* Stripe Workbench-Style Event Stream Footer */}
            <div className={`mt-3 text-[11px] font-mono truncate px-3 py-2 rounded-xl flex items-center gap-2 ${isLight ? 'bg-slate-900 text-slate-200' : 'bg-slate-950 border border-slate-800 text-slate-300'}`}>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#635BFF]/30 text-indigo-200 uppercase">
                OPS STREAM
              </span>
              <span className="truncate">{systems.aodb.last_signal}</span>
            </div>
          </div>

          {/* Spacious Live Google ADK Multi-Agent & Gemini Live Trace Stream */}
          <div className={`${cardSurface} rounded-2xl p-4 flex-1 min-h-[340px] flex flex-col transition-colors`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Activity className={`w-4 h-4 ${isLight ? 'text-[#75479C]' : 'text-purple-400'}`} />
                <span className={`text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#75479C]' : 'text-purple-300'}`}>
                  Live Gemini Multi-Agent & Tool Execution Trace
                </span>
              </div>
              <div className={`flex items-center gap-2 text-[10px] font-mono ${mutedText}`}>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className={`w-3 h-3 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} /> HITL Guardrails Active
                </span>
                <span>· {traces.length} events</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {traces.map((t: AdkTrace) => {
                const agentMap = isLight ? AGENT_BADGE_LIGHT : AGENT_BADGE_DARK;
                const policyMap = isLight ? POLICY_BADGE_LIGHT : POLICY_BADGE_DARK;
                return (
                  <div
                    key={t.id}
                    className={`${subSurface} rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2 text-[11px]`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`font-mono text-[10px] ${mutedText}`}>{t.timestamp}</span>
                        <span
                          className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                            agentMap[t.agent] || agentMap.system_bus
                          }`}
                        >
                          {t.agent}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            policyMap[t.policy] || (isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-300')
                          }`}
                        >
                          {t.policy}
                        </span>
                        {t.tool && (
                          <span
                            className={`text-[10px] font-mono flex items-center gap-0.5 ${
                              isLight ? 'text-[#0B74B0]' : 'text-sky-300'
                            }`}
                          >
                            <Zap className="w-2.5 h-2.5" /> {t.tool}
                          </span>
                        )}
                      </div>
                      <div className={`${bodyText} mt-1 leading-snug`}>{t.summary}</div>
                    </div>
                    {t.latency_ms !== undefined && t.latency_ms !== null && (
                      <span
                        className={`shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          isLight ? 'text-emerald-700 bg-emerald-50' : 'text-emerald-400 bg-emerald-500/10'
                        }`}
                      >
                        {t.latency_ms}ms
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* ================= SCREEN 2: TERMINAL MANAGER PLAYBOOKS, SENTIMENT & SUPPLY CHAIN ================= */}
      {activeConsoleTab === 'supply_chain' && (
        <div className="flex-1 flex flex-col gap-3">
          {/* TOP PANEL: Terminal Manager Command — Lounge Wait, F&B Throughput & Live Passenger Sentiment */}
          <div className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Users className={`w-4 h-4 ${isLight ? 'text-[#75479C]' : 'text-purple-400'}`} />
                  <span className={`text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#75479C]' : 'text-purple-300'}`}>
                    Terminal Manager Command · Congestion, Throughput & Sentiment Playbooks
                  </span>
                </div>
                <p className={`text-[11px] ${mutedText} mt-0.5`}>
                  Monitors lounge wait times, F&B throughput drops, and live passenger sentiment → alerts managers & diverts flyers via WhatsApp + App
                </p>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                  terminal_ops.playbook_status === 'ALERT_READY'
                    ? isLight
                      ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                    : terminal_ops.playbook_status === 'RECOVERED'
                    ? isLight
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : terminal_ops.playbook_status === 'EXECUTED'
                    ? isLight
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                    : isLight
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                PLAYBOOK: {terminal_ops.playbook_status}
              </span>
            </div>

            {/* 3 Live Terminal Health Gauges */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>East Wing Lounge Wait</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    className={`text-sm font-black tabular-nums ${
                      terminal_ops.east_lounge_occ_pct >= 90
                        ? 'text-rose-600'
                        : terminal_ops.playbook_status === 'RECOVERED'
                        ? 'text-emerald-600'
                        : primaryText
                    }`}
                  >
                    {terminal_ops.east_lounge_occ_pct}% · {terminal_ops.east_lounge_wait_mins}m wait
                  </span>
                </div>
                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                  West Wing Quiet: <strong className="text-emerald-600">{terminal_ops.west_lounge_occ_pct}% full ({terminal_ops.west_lounge_walk_mins}m walk)</strong>
                </div>
              </div>

              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Airside F&B Throughput</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    className={`text-sm font-black tabular-nums ${
                      terminal_ops.fnb_throughput_delta_pct <= -30
                        ? 'text-rose-600'
                        : terminal_ops.playbook_status === 'RECOVERED'
                        ? 'text-emerald-600'
                        : primaryText
                    }`}
                  >
                    {terminal_ops.fnb_throughput_delta_pct === 0
                      ? 'Optimal'
                      : `${terminal_ops.fnb_throughput_delta_pct}%`}{' '}
                    · {terminal_ops.fnb_backlog_mins}m prep
                  </span>
                </div>
                <div className={`text-[10px] mt-0.5 truncate ${mutedText}`}>
                  Fast Alt: <strong>{terminal_ops.underutilized_outlets}</strong>
                </div>
              </div>

              <div className={`${subSurface} rounded-xl px-3 py-2.5`}>
                <div className={`text-[10px] font-medium ${mutedText}`}>Live Passenger Sentiment</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    className={`text-sm font-black tabular-nums ${
                      terminal_ops.sentiment_label === 'NEGATIVE'
                        ? 'text-rose-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {terminal_ops.sentiment_score.toFixed(1)}★ {terminal_ops.sentiment_label}
                  </span>
                </div>
                <div className={`text-[10px] mt-0.5 truncate ${mutedText}`}>
                  {terminal_ops.sentiment_quotes[0]}
                </div>
              </div>
            </div>

            {/* Playbook Actions + Trigger Buttons */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-stretch">
              <div className={`xl:col-span-7 ${subSurface} rounded-xl p-2.5 text-[11px] space-y-1`}>
                <div className={`font-extrabold ${primaryText} flex items-center gap-1.5`}>
                  <Sparkles className="w-3.5 h-3.5 text-[#635BFF]" /> Gemini Recommended Decongestion Playbook
                </div>
                <div className={bodyText}>
                  <strong>1. Divert to Alternate Lounge:</strong> Route Gold/Silver flyers → <strong>West Wing Quiet Lounge (41% full, 4-min walk)</strong> with instant QR pass upgrade.
                </div>
                <div className={bodyText}>
                  <strong>2. Issue Instant Comfort Vouchers:</strong> Push <strong>₹600 Dining / Coffee Voucher</strong> (or <strong>₹150 Fast-Lane Credit</strong>) at <strong>Third Wave Express / Tiffin Kiosk (7-min prep)</strong>.
                </div>
              </div>

              <div className="xl:col-span-5 grid grid-cols-2 gap-2">
                <button
                  onClick={() => void fireTerminalOps('simulate_congestion')}
                  disabled={triggering !== null}
                  className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isLight
                      ? 'bg-white hover:bg-rose-50/70 border-slate-200 hover:border-rose-300 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                      : 'bg-slate-950/70 hover:bg-slate-900 border-slate-800 hover:border-rose-500/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-600">
                    <AlertTriangle className="w-3.5 h-3.5" /> 1. Trigger Surge
                  </div>
                  <div className={`text-[10px] mt-1 leading-snug ${mutedText}`}>
                    Lounge 94% (26m) · F&B -42% · Sentiment 2.6★
                  </div>
                </button>

                <button
                  onClick={() => void fireTerminalOps('execute_playbook')}
                  disabled={triggering !== null}
                  className="text-left p-2.5 rounded-xl cymbal-gradient text-white shadow-sm hover:opacity-95 transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                    <Play className="w-3.5 h-3.5" /> 2. Execute Playbook
                  </div>
                  <div className="text-[10px] mt-1 opacity-90 flex items-center gap-1">
                    <MessageCircle className="w-3 h-3" /> Divert via WhatsApp + App
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* BOTTOM 2-COLUMN GRID: Supply Chain Perishables & Duty-Free Retail Stock */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {/* ANCILLARY ENGINE 1: PERISHABLE F&B ZERO-WASTE DYNAMIC PRICING */}
            <div className={`${cardSurface} rounded-2xl p-4 flex flex-col gap-3`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-orange-700' : 'text-orange-300'}`}>
                    <Flame className="w-4 h-4" /> Ancillary 1: Perishable F&B Supply Chain
                  </div>
                  <p className={`text-[11px] ${mutedText} mt-0.5`}>
                    Dynamic pricing on expiring fresh batches → targeted to airside dwell windows
                  </p>
                </div>
              </div>

              {/* Perishable Inventory List */}
              <div className="space-y-2">
                {supply_chain.perishables.map((item) => (
                  <div key={item.item_id} className={`${subSurface} rounded-xl p-2.5 flex items-center justify-between gap-2`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl">{item.emoji}</span>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${primaryText}`}>{item.name}</div>
                        <div className={`text-[10px] flex items-center gap-2 mt-0.5 ${mutedText}`}>
                          <span>Stock: <strong className={primaryText}>{item.stock}</strong></span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> Exp {item.expiry_mins}m
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded font-bold text-[9px] ${
                              item.status === 'SURPLUS_EXPIRING'
                                ? 'bg-orange-500/20 text-orange-600'
                                : item.status === 'LOW_SCARCITY'
                                ? 'bg-rose-500/20 text-rose-600'
                                : 'bg-emerald-500/15 text-emerald-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xs font-extrabold ${primaryText}`}>₹{item.offer_price_inr}</div>
                      {item.discount_pct > 0 && (
                        <div className="text-[10px] font-bold text-emerald-600">
                          -{item.discount_pct}% Flash
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Perishable Supply Chain Triggers */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => void fireSupplyChain('perishable_surplus', 'PER-01')}
                  disabled={triggering !== null}
                  className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-orange-50 hover:bg-orange-100 border-orange-200'
                      : 'bg-orange-500/15 hover:bg-orange-500/25 border-orange-500/35'
                  }`}
                >
                  <div className={`flex items-center gap-1 text-[11px] font-extrabold ${isLight ? 'text-orange-800' : 'text-orange-300'}`}>
                    <TrendingDown className="w-3.5 h-3.5" /> High Surplus (Exp 55m)
                  </div>
                  <div className={`text-[10px] mt-0.5 ${isLight ? 'text-orange-950/75' : 'text-slate-300'}`}>
                    Auto-creates 35% Flash Offer → pushes to {persona.first_name}’s app
                  </div>
                </button>

                <button
                  onClick={() => void fireSupplyChain('perishable_low', 'PER-02')}
                  disabled={triggering !== null}
                  className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-rose-50 hover:bg-rose-100 border-rose-200'
                      : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/35'
                  }`}
                >
                  <div className={`flex items-center gap-1 text-[11px] font-extrabold ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
                    <Flame className="w-3.5 h-3.5" /> Low Stock (Last 2)
                  </div>
                  <div className={`text-[10px] mt-0.5 ${isLight ? 'text-rose-950/75' : 'text-slate-300'}`}>
                    Removes discount → pushes {persona.tier} VIP Priority Hold
                  </div>
                </button>
              </div>
            </div>

            {/* ANCILLARY ENGINE 2: DUTY-FREE & RETAIL STOCK PERSONALIZATION */}
            <div className={`${cardSurface} rounded-2xl p-4 flex flex-col gap-3`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#BD3861]' : 'text-pink-300'}`}>
                    <PackageCheck className="w-4 h-4" /> Ancillary 2: Duty-Free Retail Stock Engine
                  </div>
                  <p className={`text-[11px] ${mutedText} mt-0.5`}>
                    Inventory restocks, overstock clearance & scarcity alerts personalized by tier & wishlist
                  </p>
                </div>
              </div>

              {/* Retail Inventory List */}
              <div className="space-y-2">
                {supply_chain.retail_stock.map((item) => (
                  <div key={item.sku} className={`${subSurface} rounded-xl p-2.5 flex items-center justify-between gap-2`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl">{item.emoji}</span>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${primaryText}`}>{item.name}</div>
                        <div className={`text-[10px] flex items-center gap-2 mt-0.5 ${mutedText}`}>
                          <span>Qty: <strong className={primaryText}>{item.stock}</strong></span>
                          {item.wishlist_match && (
                            <span className="text-[#75479C] font-bold">★ Wishlist</span>
                          )}
                          <span
                            className={`px-1.5 py-0.2 rounded font-bold text-[9px] ${
                              item.status === 'BACK_IN_STOCK'
                                ? 'bg-emerald-500/20 text-emerald-700'
                                : item.status === 'OVERSTOCK'
                                ? 'bg-purple-500/20 text-[#75479C]'
                                : item.status === 'OUT_OF_STOCK' || item.status === 'LOW_STOCK'
                                ? 'bg-rose-500/20 text-rose-600'
                                : 'bg-slate-500/15 text-slate-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xs font-extrabold ${primaryText}`}>
                        ₹{item.offer_price_inr.toLocaleString('en-IN')}
                      </div>
                      {item.discount_pct > 0 && (
                        <div className="text-[10px] font-bold text-emerald-600">
                          -{item.discount_pct}% Offer
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Retail Supply Chain Triggers */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <button
                  onClick={() => void fireSupplyChain('retail_back_in_stock', 'MDF-PF-003')}
                  disabled={triggering !== null}
                  className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35'
                  }`}
                >
                  <div className={`flex items-center gap-1 text-[10px] font-extrabold ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                    <TrendingUp className="w-3 h-3" /> Back in Stock
                  </div>
                  <div className={`text-[9px] mt-0.5 ${isLight ? 'text-emerald-950/75' : 'text-slate-300'}`}>
                    Jo Malone +24 → 10% Alert
                  </div>
                </button>

                <button
                  onClick={() => void fireSupplyChain('retail_overstock', 'MDF-CH-005')}
                  disabled={triggering !== null}
                  className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-purple-50 hover:bg-purple-100 border-purple-200'
                      : 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/35'
                  }`}
                >
                  <div className={`flex items-center gap-1 text-[10px] font-extrabold ${isLight ? 'text-[#75479C]' : 'text-purple-300'}`}>
                    <Tag className="w-3 h-3" /> High Stock (56)
                  </div>
                  <div className={`text-[9px] mt-0.5 ${isLight ? 'text-purple-950/75' : 'text-slate-300'}`}>
                    Pralines → 25% Share-Cart
                  </div>
                </button>

                <button
                  onClick={() => void fireSupplyChain('retail_low_stock', 'MDF-SM-001')}
                  disabled={triggering !== null}
                  className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100 border-amber-200'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/35'
                  }`}
                >
                  <div className={`flex items-center gap-1 text-[10px] font-extrabold ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>
                    <AlertTriangle className="w-3 h-3" /> Low Stock (2)
                  </div>
                  <div className={`text-[9px] mt-0.5 ${isLight ? 'text-amber-950/75' : 'text-slate-300'}`}>
                    Single Malt → VIP Lock
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Personalized Offers Generated Feed */}
          <div className={`${cardSurface} rounded-2xl p-4 flex-1 min-h-[190px] flex flex-col`}>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${isLight ? 'text-[#75479C]' : 'text-purple-400'}`} />
                <span className={`text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#75479C]' : 'text-purple-300'}`}>
                  Live Personalized Offers Pushed to {persona.name} ({persona.tier} · {flight.dwell_time_mins}m dwell)
                </span>
              </div>
              <span className={`text-[10px] font-mono ${mutedText}`}>
                {supply_chain.active_offers.length} generated
              </span>
            </div>

            {supply_chain.active_offers.length === 0 ? (
              <div className={`flex-1 flex flex-col items-center justify-center text-center py-6 ${mutedText}`}>
                <Boxes className="w-7 h-7 mb-2 opacity-50" />
                <div className="text-xs font-bold">No supply-chain offers triggered yet</div>
                <div className="text-[11px] mt-0.5 max-w-md">
                  Click any stock trigger above (Perishable Surplus, Back in Stock, High Stock, or Low Stock) to see Gemini generate a personalized offer and push it live to the traveler’s mobile screen.
                </div>
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto pr-1">
                {supply_chain.active_offers.map((o) => (
                  <div
                    key={o.offer_id}
                    className={`${subSurface} rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-400">{o.timestamp}</span>
                        <span className={`text-xs font-extrabold ${primaryText}`}>{o.headline}</span>
                      </div>
                      <div className={`text-[11px] mt-0.5 ${bodyText}`}>{o.reason}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className={`text-sm font-black ${isLight ? 'text-[#BD3861]' : 'text-pink-300'}`}>
                        ₹{o.price_inr.toLocaleString('en-IN')}
                      </div>
                      {o.discount_pct > 0 && (
                        <div className="text-[10px] text-emerald-600 font-bold">
                          Save {o.discount_pct}%
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SCREEN 3: END-TO-END SYSTEM ARCHITECTURE (VECTOR SVG VIEWER) ================= */}
      {activeConsoleTab === 'architecture' && (
        <div
          className={
            archExpanded
              ? 'fixed inset-4 z-50 flex flex-col gap-3 rounded-3xl p-4 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl shadow-2xl border border-slate-200'
              : `${cardSurface} rounded-2xl p-4 flex-1 min-h-[560px] flex flex-col gap-3`
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Network className={`w-4 h-4 ${isLight ? 'text-[#75479C]' : 'text-purple-400'}`} />
                <span className={`text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-[#75479C]' : 'text-purple-300'}`}>
                  Cymbal One End-to-End Agentic Architecture · Powered by Google Gemini
                </span>
              </div>
              <p className={`text-[11px] ${mutedText} mt-0.5`}>
                Channels (App, WhatsApp, Gemini Live Voice/Vision) → Gemini Multi-Agent Orchestrator & HITL Guardrails → Real-Time Event Bus → Airport & Retail Systems
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className={`inline-flex items-center rounded-xl border p-0.5 ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-700'}`}>
                <button
                  type="button"
                  onClick={() => setArchZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                  className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-white text-slate-700' : 'hover:bg-slate-800 text-slate-200'}`}
                  title="Zoom Out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setArchZoom(1)}
                  className={`px-2 py-1 text-[10px] font-mono font-bold cursor-pointer ${primaryText}`}
                  title="Reset Zoom"
                >
                  {Math.round(archZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setArchZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
                  className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-white text-slate-700' : 'hover:bg-slate-800 text-slate-200'}`}
                  title="Zoom In"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <a
                href="/cymbal_one_architecture.svg"
                target="_blank"
                rel="noreferrer"
                className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 transition-colors ${btnNeutral}`}
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Vector SVG
              </a>
              <button
                type="button"
                onClick={() => setArchExpanded((v) => !v)}
                className="cymbal-gradient text-white text-[11px] font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 shadow-xs cursor-pointer"
              >
                {archExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                {archExpanded ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[480px] w-full rounded-2xl overflow-auto border border-slate-200/90 bg-[#f8fafd] p-4 flex items-center justify-center">
            <img
              src="/cymbal_one_architecture.svg"
              alt="Cymbal One Agentic Airport Architecture"
              style={{ transform: `scale(${archZoom})`, transformOrigin: 'center center' }}
              className="max-w-full max-h-full object-contain transition-transform duration-200 select-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};
