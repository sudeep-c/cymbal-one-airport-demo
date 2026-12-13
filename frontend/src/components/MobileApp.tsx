import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Briefcase,
  Camera,
  Car,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Fingerprint,
  Home,
  Loader2,
  Mic,
  Plane,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Users,
  Utensils,
  Armchair,
  ArrowRight,
  ScanLine,
  MapPin,
  MessageCircle,
  History,
} from 'lucide-react';
import { generateSampleImage } from '../api';
import type { CatalogResponse, ChatMessage, EcosystemState } from '../types';
import { ProposalCard, QrPassCard } from './InteractiveCards';
import { IndoorWayfinder } from './IndoorWayfinder';
import { LiveVoiceModal } from './LiveVoiceModal';
import { WhatsAppView } from './WhatsAppView';

export type MobileTab = 'home' | 'trips' | 'concierge' | 'dutyfree' | 'rewards' | 'map';

interface MobileAppProps {
  state: EcosystemState;
  catalog: CatalogResponse | null;
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
  messages: ChatMessage[];
  chatLoading: boolean;
  onSendChat: (text: string, imageBase64?: string, imageMime?: string, imageLabel?: string) => Promise<void>;
  onApproveProposal: (proposalId: string, burnPoints?: number, selectedIndices?: number[]) => Promise<void>;
  onAddToCart: (sku: string) => Promise<void>;
  onCheckoutCart: () => Promise<void>;
  onOrderFnb: (itemId: string) => Promise<void>;
  onSimulateFamilyAdd: () => Promise<void>;
  onWhatsAppReply: (actionId: string, text?: string) => Promise<void>;
  onDismissWhatsAppBanner: () => Promise<void>;
  onShareCartWhatsApp: () => Promise<void>;
  fullscreen?: boolean;
}

const QUICK_PROMPTS: Record<string, string[]> = {
  rohan: [
    'Check my live dwell time & Signature Card perks',
    'Find a luxury perfume gift under ₹12,000 at T2 Duty-Free',
    'Order quick coffee & toast to my boarding gate',
  ],
  priya: [
    'Flying EK 507 tonight with my parents — bundle Priority Assist wheelchair escort, Lounge for 3 & Valet',
    'Find Swiss chocolates & skincare for Share Your Cart',
    'Check my Platinum Card complimentary lounge visits',
  ],
  vikram: [
    'Kitna time bacha hai boarding mein? Check security wait',
    'Order espresso + toast delivered to Gate 05',
    'Can I use Cymbal Lounge at Ahmedabad T1 with my card?',
  ],
};

export const MobileApp: React.FC<MobileAppProps> = ({
  state,
  catalog,
  activeTab,
  onTabChange,
  messages,
  chatLoading,
  onSendChat,
  onApproveProposal,
  onAddToCart,
  onCheckoutCart,
  onOrderFnb,
  onSimulateFamilyAdd,
  onWhatsAppReply,
  onDismissWhatsAppBanner,
  onShareCartWhatsApp,
  fullscreen = false,
}) => {
  const [inputText, setInputText] = useState('');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [dutyFreeSection, setDutyFreeSection] = useState<'dutyfree' | 'fnb'>('dutyfree');
  const [copiedShare, setCopiedShare] = useState(false);
  const [mapTargetPoiId, setMapTargetPoiId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const { persona, flight, bookings, duty_free_cart, duty_free_summary, proposals, proactive_alerts, whatsapp } = state;
  const activeAlerts = proactive_alerts.filter((a) => a.status === 'ACTIVE');
  const pendingProposals = proposals.filter((p) => p.status === 'PENDING_APPROVAL');

  const dwellHrs = Math.floor(flight.dwell_time_mins / 60);
  const dwellMins = flight.dwell_time_mins % 60;
  const dwellFormatted = dwellHrs > 0 ? `${dwellHrs}h ${dwellMins}m` : `${dwellMins}m`;

  const handleSubmitChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const txt = inputText.trim();
    if (!txt || chatLoading) return;
    setInputText('');
    await onSendChat(txt);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      onTabChange('concierge');
      await onSendChat(
        'Analyze this photo — if it is a boarding pass sync my flight; if it is a gift/product find matching items at Mumbai Duty-Free.',
        dataUrl,
        file.type || 'image/png',
        file.name
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDemoVision = async (kind: 'boarding_pass' | 'perfume_gift') => {
    const dataUrl = generateSampleImage(kind);
    onTabChange('concierge');
    const prompt =
      kind === 'boarding_pass'
        ? 'I just scanned my new boarding pass. Sync my flight, gate, and terminal, then suggest the best dwell-time plan.'
        : 'I snapped this fragrance gift photo. Find the closest match in stock at Mumbai T2 Duty-Free, check my customs allowance, and add it to my Share Your Cart.';
    await onSendChat(
      prompt,
      dataUrl,
      'image/png',
      kind === 'boarding_pass' ? 'Boarding Pass Scan' : 'Luxury Cologne Photo'
    );
  };

  const renderMessageText = (text: string) => {
    return text.split('\n').map((line, i) => {
      const formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      return (
        <p
          key={i}
          className={line.trim() === '' ? 'h-1.5' : 'leading-relaxed'}
          dangerouslySetInnerHTML={{ __html: formatted }}
        />
      );
    });
  };

  const serviceGrid = [
    {
      label: 'Cymbal Lounge',
      sub: `${persona.card.lounge_quota_remaining} Free`,
      icon: Armchair,
      color: 'from-[#0B74B0] to-[#3B5998]',
      action: () => {
        onTabChange('concierge');
        void onSendChat('Check Cymbal Lounge availability and my complimentary card visits.');
      },
    },
    {
      label: 'Priority Assist',
      sub: 'Meet & Greet',
      icon: ShieldCheck,
      color: 'from-[#75479C] to-[#9B3B8B]',
      action: () => {
        onTabChange('concierge');
        void onSendChat('Prepare a Priority Meet & Greet bundle with my card perks.');
      },
    },
    {
      label: 'Duty-Free',
      sub: 'Share Cart',
      icon: ShoppingBag,
      color: 'from-[#BD3861] to-[#D94F4F]',
      action: () => {
        setDutyFreeSection('dutyfree');
        onTabChange('dutyfree');
      },
    },
    {
      label: 'F&B Gate',
      sub: '8m Delivery',
      icon: Utensils,
      color: 'from-[#E06D3B] to-[#C93B6B]',
      action: () => {
        setDutyFreeSection('fnb');
        onTabChange('dutyfree');
      },
    },
    {
      label: 'Wayfinder',
      sub: `${flight.gate_walk_mins}m Map`,
      icon: MapPin,
      color: 'from-[#0B74B0] to-[#0E9AA7]',
      action: () => onTabChange('map'),
    },
    {
      label: 'Snap & Shop',
      sub: 'Gemini Vision',
      icon: Camera,
      color: 'from-[#4F46E5] to-[#75479C]',
      action: () => void handleDemoVision('perfume_gift'),
    },
    {
      label: 'Share Cart',
      sub: 'Family Link',
      icon: Share2,
      color: 'from-[#16A34A] to-[#0D9488]',
      action: () => {
        setDutyFreeSection('dutyfree');
        onTabChange('dutyfree');
      },
    },
    {
      label: 'Live Voice',
      sub: 'Hands-Free',
      icon: Mic,
      color: 'from-[#0B74B0] via-[#75479C] to-[#BD3861]',
      action: () => setVoiceOpen(true),
    },
  ];

  const shellClass = fullscreen
    ? 'w-full max-w-[430px] h-[100dvh] mx-auto bg-[#F5F6FA] flex flex-col relative overflow-hidden shadow-2xl'
    : 'w-[396px] h-[820px] max-h-[calc(100vh-56px)] rounded-[48px] border-[10px] border-slate-900 bg-[#F5F6FA] flex flex-col relative overflow-hidden shadow-[0_30px_90px_rgba(15,23,42,0.28),0_0_0_1px_rgba(255,255,255,0.45)] ring-1 ring-slate-900/10 shrink-0';

  return (
    <div className={shellClass}>
      {/* Phone Dynamic Island / Status Bar (Desktop Frame Mode) */}
      {!fullscreen && (
        <div className="bg-[#0B74B0] text-white px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-semibold select-none shrink-0">
          <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <div className="w-24 h-5 bg-slate-950 rounded-full flex items-center justify-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[9px] font-mono text-white/80">GEMINI LIVE</span>
          </div>
          <div className="flex items-center gap-1 text-[10px]">
            <span>5G</span>
            <span>94%</span>
          </div>
        </div>
      )}

      {/* Authentic Cymbal One Brand Header */}
      <div className="cymbal-gradient text-white px-4 pt-2.5 pb-3.5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-white rounded-xl px-2 py-1 shadow-xs flex items-center gap-0.5">
              <span className="text-[13px] font-extrabold tracking-tight cymbal-text-gradient">cymbal</span>
              <span className="text-[13px] font-black text-slate-900">One</span>
            </div>
            <div className="leading-tight">
              <div className="text-[10px] uppercase tracking-wider opacity-85 font-semibold">
                {flight.terminal.split('·')[0].trim()}
              </div>
              <div className="text-xs font-bold flex items-center gap-1">
                Hi, {persona.first_name}
                <span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded-full font-semibold">
                  {persona.tier}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setWhatsAppOpen(true);
                void onDismissWhatsAppBanner();
              }}
              className="relative w-8 h-8 rounded-full bg-[#25D366]/90 hover:bg-[#25D366] text-white flex items-center justify-center shadow-xs cursor-pointer"
              title="Open Cymbal One Official on WhatsApp"
            >
              <MessageCircle className="w-4 h-4" />
              {whatsapp.unread_count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">
                  {whatsapp.unread_count}
                </span>
              )}
            </button>
            <button
              onClick={() => onTabChange('rewards')}
              className="bg-white/15 hover:bg-white/25 backdrop-blur-sm px-2.5 py-1 rounded-full flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Award className="w-3.5 h-3.5 text-amber-300" />
              {persona.points_balance.toLocaleString('en-IN')}
            </button>
            <button
              onClick={() => onTabChange('concierge')}
              className="relative w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              title="Notifications & Agent Alerts"
            >
              <Bell className="w-4 h-4" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center animate-bounce">
                  {activeAlerts.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Realistic iOS Floating WhatsApp Push Notification Banner (Option A) */}
      {whatsapp.active_banner && !whatsAppOpen && (
        <button
          type="button"
          onClick={() => {
            setWhatsAppOpen(true);
            void onDismissWhatsAppBanner();
          }}
          className="absolute top-12 inset-x-3 z-40 bg-white/95 backdrop-blur-xl rounded-2xl p-3 shadow-2xl border border-emerald-200/90 text-left flex items-start gap-2.5 animate-bounce cursor-pointer"
          style={{ animationIterationCount: 2, animationDuration: '0.7s' }}
        >
          <div className="w-9 h-9 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-slate-900 truncate">
                {whatsapp.active_banner.title}
              </span>
              <span className="text-[9px] font-bold text-[#008069] shrink-0">WHATSAPP · NOW</span>
            </div>
            <div className="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
              {whatsapp.active_banner.preview}
            </div>
          </div>
        </button>
      )}

      {/* Main Scrollable Screen Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-20">
        {/* ================= TAB 1: HOME (LIVE DWELL-TIME HUB) ================= */}
        {activeTab === 'home' && (
          <div className="px-3.5 pt-3 space-y-3.5">
            {/* Logged-In Past History & En Route Strip (Persona 2: Vikram before airport arrival) */}
            {persona.past_history && (
              <div className="bg-emerald-50/90 border border-emerald-200/80 rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <History className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold text-emerald-900 uppercase tracking-wide">
                      En Route to Airport · {persona.past_history.en_route_eta_mins}m away in Cab
                    </div>
                    <div className="text-[10px] text-emerald-800 truncate">
                      {persona.past_history.summary}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWhatsAppOpen(true)}
                  className="shrink-0 text-[10px] font-bold bg-[#25D366] text-white px-2 py-1 rounded-lg cursor-pointer"
                >
                  WhatsApp
                </button>
              </div>
            )}

            {/* Proactive Gemini Disruption / Alert Banner */}
            {activeAlerts.length > 0 && (
              <div
                className={`rounded-2xl p-3 border shadow-sm ${
                  activeAlerts[0].severity === 'critical'
                    ? 'bg-rose-50 border-rose-200'
                    : activeAlerts[0].severity === 'warning'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-sky-50 border-sky-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      activeAlerts[0].severity === 'critical'
                        ? 'bg-rose-600 text-white'
                        : activeAlerts[0].severity === 'warning'
                        ? 'bg-amber-500 text-white'
                        : 'cymbal-gradient text-white'
                    }`}
                  >
                    {activeAlerts[0].severity === 'info' ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-slate-900 leading-snug">
                      {activeAlerts[0].title}
                    </div>
                    <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                      {activeAlerts[0].message}
                    </p>
                    {activeAlerts[0].proposal_id && (
                      <button
                        onClick={() => onTabChange('concierge')}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-white cymbal-gradient px-3 py-1.5 rounded-xl shadow-xs cursor-pointer"
                      >
                        Review 1-Tap Plan <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Live Flight & Dwell-Time Companion Card */}
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-900">{flight.flight_number}</span>
                  <span className="text-[11px] text-slate-400">· {flight.airline}</span>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                    flight.status === 'DELAYED'
                      ? 'bg-amber-100 text-amber-800'
                      : flight.status === 'BOARDING_SOON'
                      ? 'bg-purple-100 text-[#75479C]'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {flight.status === 'DELAYED'
                    ? `DELAYED +${flight.delay_mins}m`
                    : flight.status === 'BOARDING_SOON'
                    ? 'BOARDING SOON'
                    : 'ON TIME'}
                </span>
              </div>

              {/* Route + Dwell Ring */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-slate-900 tracking-tight">{flight.origin}</span>
                    <Plane className="w-4 h-4 text-[#75479C]" />
                    <span className="text-2xl font-black text-slate-900 tracking-tight">{flight.destination}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {flight.origin_city} → {flight.destination_city} · ETD{' '}
                    <span className="font-bold text-slate-800">{flight.estimated_departure}</span>
                  </div>
                </div>

                {/* Dwell-Time Pill Ring */}
                <div
                  className={`rounded-2xl px-3 py-2 text-center border ${
                    flight.dwell_time_mins >= 120
                      ? 'bg-purple-50 border-purple-200'
                      : flight.security_wait_mins >= 30
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-sky-50 border-sky-200'
                  }`}
                >
                  <div className="text-[9px] uppercase font-bold tracking-wider text-slate-500">
                    Dwell Window
                  </div>
                  <div className="text-lg font-black cymbal-text-gradient leading-tight">
                    {dwellFormatted}
                  </div>
                </div>
              </div>

              {/* Live Terminal Telemetry Bar */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onTabChange('map')}
                  className="bg-slate-50 hover:bg-sky-50/80 rounded-xl p-2 text-center transition-colors cursor-pointer ring-1 ring-transparent hover:ring-sky-200"
                >
                  <div className="text-[9px] uppercase font-semibold text-slate-400">Boarding Gate</div>
                  <div className="text-xs font-extrabold text-slate-900 mt-0.5">{flight.gate}</div>
                  <div className="text-[9px] font-bold text-[#0B74B0] flex items-center justify-center gap-0.5">
                    <MapPin className="w-2.5 h-2.5" /> {flight.gate_walk_mins}m · Map
                  </div>
                </button>
                <div
                  className={`rounded-xl p-2 text-center ${
                    flight.security_wait_mins >= 30 ? 'bg-rose-50 ring-1 ring-rose-200' : 'bg-slate-50'
                  }`}
                >
                  <div className="text-[9px] uppercase font-semibold text-slate-400">Security Wait</div>
                  <div
                    className={`text-xs font-extrabold mt-0.5 ${
                      flight.security_wait_mins >= 30 ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {flight.security_wait_mins} mins
                  </div>
                  <div className="text-[9px] text-emerald-600 font-semibold">
                    Biometric Lane {flight.digiyatra_wait_mins}m
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-2 text-center">
                  <div className="text-[9px] uppercase font-semibold text-slate-400">Active Passes</div>
                  <div className="text-xs font-extrabold text-[#75479C] mt-0.5">{bookings.length} Live</div>
                  <button
                    onClick={() => onTabChange('trips')}
                    className="text-[9px] font-bold text-[#0B74B0] underline cursor-pointer"
                  >
                    View QR
                  </button>
                </div>
              </div>
            </div>

            {/* Clean Flight & Dwell Card stays uncluttered; pending plans open on next screen when clicked */}

            {/* Gemini Agentic Prompt Launcher Card */}
            <div className="cymbal-gradient rounded-2xl p-3.5 text-white shadow-md shadow-purple-900/15">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-90">
                    <Sparkles className="w-3.5 h-3.5" /> Gemini Airport Concierge
                  </div>
                  <div className="text-[13px] font-bold mt-0.5">
                    Plan your {dwellFormatted} at {flight.origin} in one ask
                  </div>
                </div>
                <button
                  onClick={() => setVoiceOpen(true)}
                  className="w-10 h-10 rounded-2xl bg-white text-[#75479C] flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0"
                  title="Start Gemini Live Voice"
                >
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto no-scrollbar">
                {(QUICK_PROMPTS[persona.id] || QUICK_PROMPTS.rohan).slice(0, 2).map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      onTabChange('concierge');
                      void onSendChat(q);
                    }}
                    className="shrink-0 text-[10px] font-semibold bg-white/15 hover:bg-white/25 backdrop-blur-sm px-2.5 py-1.5 rounded-xl text-left max-w-[215px] truncate cursor-pointer"
                  >
                    “{q}”
                  </button>
                ))}
              </div>
            </div>

            {/* Authentic Cymbal One Rounded Squircle Service Grid */}
            <div>
              <div className="flex items-center justify-between mb-2 px-0.5">
                <span className="text-xs font-extrabold text-slate-900">Airport Services</span>
                <span className="text-[10px] font-semibold text-[#75479C]">Powered by Cymbal Airports</span>
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {serviceGrid.map((svc) => {
                  const Icon = svc.icon;
                  return (
                    <button
                      key={svc.label}
                      onClick={svc.action}
                      className="flex flex-col items-center bg-white rounded-2xl p-2.5 border border-slate-200/70 shadow-2xs hover:border-purple-300 active:scale-95 transition-all cursor-pointer"
                    >
                      <div
                        className={`w-10 h-10 rounded-[14px] bg-gradient-to-br ${svc.color} text-white flex items-center justify-center shadow-sm`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-800 mt-1.5 leading-tight text-center">
                        {svc.label}
                      </span>
                      <span className="text-[9px] text-slate-400 font-medium leading-tight mt-0.5">
                        {svc.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vision & Share Your Cart Spotlight Card */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-50 text-[#75479C]">
                  Gemini Vision & Social Commerce
                </span>
                <span className="text-[10px] font-semibold text-[#BD3861]">
                  {duty_free_summary.item_count} in Shared Cart
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => void handleDemoVision('perfume_gift')}
                  className="text-left p-2.5 rounded-xl bg-pink-50/70 hover:bg-pink-100/70 border border-pink-200/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#BD3861]">
                    <Camera className="w-3.5 h-3.5" /> Snap Gift Photo
                  </div>
                  <div className="text-[10px] text-slate-600 mt-0.5">Match T2 Duty-Free stock</div>
                </button>
                <button
                  onClick={() => void handleDemoVision('boarding_pass')}
                  className="text-left p-2.5 rounded-xl bg-sky-50/70 hover:bg-sky-100/70 border border-sky-200/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0B74B0]">
                    <ScanLine className="w-3.5 h-3.5" /> Scan Boarding Pass
                  </div>
                  <div className="text-[10px] text-slate-600 mt-0.5">Auto-sync Terminal trip</div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: MY TRIPS & DIGITAL QR PASSES ================= */}
        {activeTab === 'trips' && (
          <div className="px-3.5 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Curb-to-Gate Timeline</h2>
                <p className="text-[11px] text-slate-500">
                  {flight.flight_number} · {flight.origin}→{flight.destination} · {flight.gate}
                </p>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-purple-50 text-[#75479C]">
                {bookings.length} Digital Pass{bookings.length !== 1 ? 'es' : ''}
              </span>
            </div>

            {bookings.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center border border-slate-200/80">
                <Ticket className="w-8 h-8 text-[#75479C] mx-auto mb-2 opacity-75" />
                <div className="text-xs font-bold text-slate-800">No active airport passes yet</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Ask Gemini Concierge to bundle Cymbal Lounge, Priority Meet & Greet, Duty-Free, or Valet in one tap.
                </p>
                <button
                  onClick={() => onTabChange('concierge')}
                  className="mt-3 cymbal-gradient text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Open Gemini Concierge
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {bookings.map((pass) => (
                  <QrPassCard key={pass.booking_id} pass={pass} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: GEMINI CONCIERGE (CHAT + VISION + VOICE) ================= */}
        {activeTab === 'concierge' && (
          <div className="px-3.5 pt-3 flex flex-col min-h-full">
            {/* Multimodal Toolbar */}
            <div className="flex items-center gap-1.5 mb-3 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setVoiceOpen(true)}
                className="shrink-0 cymbal-gradient text-white text-[11px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" /> Live Voice
              </button>
              <button
                onClick={() => onTabChange('map')}
                className="shrink-0 bg-white border border-sky-200 text-[#0B74B0] text-[11px] font-semibold px-2.5 py-1.5 rounded-full flex items-center gap-1 cursor-pointer hover:bg-sky-50"
              >
                <MapPin className="w-3.5 h-3.5" /> Terminal Map
              </button>
              <button
                onClick={() => void handleDemoVision('boarding_pass')}
                disabled={chatLoading}
                className="shrink-0 bg-white border border-purple-200 text-[#75479C] text-[11px] font-semibold px-2.5 py-1.5 rounded-full flex items-center gap-1 cursor-pointer hover:bg-purple-50"
              >
                <ScanLine className="w-3.5 h-3.5" /> Demo Boarding Pass
              </button>
              <button
                onClick={() => void handleDemoVision('perfume_gift')}
                disabled={chatLoading}
                className="shrink-0 bg-white border border-pink-200 text-[#BD3861] text-[11px] font-semibold px-2.5 py-1.5 rounded-full flex items-center gap-1 cursor-pointer hover:bg-pink-50"
              >
                <Camera className="w-3.5 h-3.5" /> Demo Gift Photo
              </button>
            </div>

            {/* Active Proposals from Proactive Signals or Tool Calls */}
            {proposals.length > 0 && (
              <div className="space-y-2.5 mb-3">
                {proposals.slice(-2).map((p) => (
                  <ProposalCard
                    key={p.proposal_id}
                    proposal={p}
                    pointsBalance={persona.points_balance}
                    onApprove={onApproveProposal}
                  />
                ))}
              </div>
            )}

            {/* Chat Thread */}
            <div className="space-y-2.5 flex-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                      m.role === 'user'
                        ? 'cymbal-gradient text-white rounded-br-md'
                        : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-md'
                    }`}
                  >
                    {m.imagePreview && (
                      <div className="mb-2">
                        <img
                          src={m.imagePreview}
                          alt={m.imageLabel || 'Uploaded image'}
                          className="rounded-xl w-full max-h-36 object-cover border border-white/25"
                        />
                        {m.imageLabel && (
                          <div className="text-[10px] opacity-85 mt-1 font-medium">
                            📷 {m.imageLabel}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="space-y-1">{renderMessageText(m.text)}</div>
                    {m.role === 'assistant' && m.wayfinderLink && (
                      <button
                        type="button"
                        onClick={() => {
                          setMapTargetPoiId(m.wayfinderLink!.poi_id);
                          onTabChange('map');
                        }}
                        className="mt-2.5 w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0 text-left">
                          <span className="w-6 h-6 rounded-lg bg-[#007AFF] flex items-center justify-center shrink-0">
                            <MapPin className="w-3.5 h-3.5 text-white" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold truncate">{m.wayfinderLink.label}</div>
                            <div className="text-[9px] text-slate-300">
                              Open Live Indoor Wayfinder · {m.wayfinderLink.walk_mins}m walk
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      </button>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-0.5 px-1">{m.timestamp}</span>
                </div>
              ))}

              {chatLoading && (
                <div className="flex items-center gap-2 bg-white border border-purple-200 rounded-2xl px-3.5 py-2.5 text-xs text-[#75479C] w-fit shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="font-medium">Gemini Agents coordinating airport systems...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Prompt Chips */}
            <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(QUICK_PROMPTS[persona.id] || QUICK_PROMPTS.rohan).map((q, idx) => (
                <button
                  key={idx}
                  disabled={chatLoading}
                  onClick={() => void onSendChat(q)}
                  className="shrink-0 text-[10px] font-semibold bg-white border border-slate-200 hover:border-purple-300 text-slate-700 px-2.5 py-1.5 rounded-xl cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Input Bar */}
            <form
              onSubmit={handleSubmitChat}
              className="mt-2 mb-2 bg-white rounded-2xl border border-slate-200 p-1.5 flex items-center gap-1.5 shadow-xs sticky bottom-0"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-purple-50 text-slate-600 hover:text-[#75479C] flex items-center justify-center shrink-0 cursor-pointer"
                title="Upload Boarding Pass or Product Photo"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask in English or Hinglish..."
                className="flex-1 text-xs bg-transparent px-1.5 py-1.5 outline-none text-slate-900 placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setVoiceOpen(true)}
                className="w-8 h-8 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#75479C] flex items-center justify-center shrink-0 cursor-pointer"
                title="Start Indian English Live Voice Call"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={chatLoading || !inputText.trim()}
                className="w-8 h-8 rounded-xl cymbal-gradient text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* ================= TAB 4: DUTY-FREE & AIRSIDE DINING ================= */}
        {activeTab === 'dutyfree' && (
          <div className="px-3.5 pt-3 space-y-3">
            {/* Sub-tab Switcher */}
            <div className="bg-slate-200/70 p-1 rounded-2xl grid grid-cols-2 gap-1">
              <button
                onClick={() => setDutyFreeSection('dutyfree')}
                className={`text-xs font-bold py-2 rounded-xl transition-all cursor-pointer ${
                  dutyFreeSection === 'dutyfree' ? 'bg-white text-[#75479C] shadow-xs' : 'text-slate-600'
                }`}
              >
                Mumbai Duty-Free ({duty_free_summary.item_count})
              </button>
              <button
                onClick={() => setDutyFreeSection('fnb')}
                className={`text-xs font-bold py-2 rounded-xl transition-all cursor-pointer ${
                  dutyFreeSection === 'fnb' ? 'bg-white text-[#BD3861] shadow-xs' : 'text-slate-600'
                }`}
              >
                F&B Gate Delivery
              </button>
            </div>

            {dutyFreeSection === 'dutyfree' ? (
              <>
                {/* Share Your Cart + Customs Allowance Card */}
                <div className="bg-white rounded-2xl p-3.5 border border-purple-200/70 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Share2 className="w-4 h-4 text-[#BD3861]" />
                      <span className="text-xs font-extrabold text-slate-900">Share Your Cart</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      Customs OK
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Users className="w-3.5 h-3.5 text-[#75479C] shrink-0" />
                      <span className="truncate">
                        Shared with:{' '}
                        <strong>
                          {duty_free_cart.shared_with.length > 0
                            ? duty_free_cart.shared_with.join(', ')
                            : 'Invite family'}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void onShareCartWhatsApp();
                        setCopiedShare(true);
                        setTimeout(() => setCopiedShare(false), 1800);
                      }}
                      className="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-[#25D366] hover:bg-[#1FB858] text-white flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3 h-3" />
                      {copiedShare ? 'Sent!' : 'WhatsApp'}
                    </button>
                  </div>

                  {/* Direct Vision & Family-Add Demo Actions inside Duty-Free */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleDemoVision('perfume_gift')}
                      className="text-[10px] font-bold py-1.5 px-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-[#BD3861] border border-pink-200/70 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" /> Snap Gift (Vision)
                    </button>
                    <button
                      type="button"
                      onClick={() => void onSimulateFamilyAdd()}
                      className="text-[10px] font-bold py-1.5 px-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0B74B0] border border-sky-200/70 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" /> + Family Add Item
                    </button>
                  </div>

                  {/* Customs Gauges */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="bg-slate-50 rounded-xl p-2">
                      <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                        <span>Allowance</span>
                        <span className="text-slate-800">
                          ₹{duty_free_summary.total_inr.toLocaleString('en-IN')} / ₹50k
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full cymbal-gradient rounded-full transition-all"
                          style={{ width: `${Math.min(100, (duty_free_summary.total_inr / 50000) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2">
                      <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                        <span>Spirits Limit</span>
                        <span className="text-slate-800">{duty_free_summary.total_liters}L / 2.0L</span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full bg-[#0B74B0] rounded-full transition-all"
                          style={{ width: `${Math.min(100, (duty_free_summary.total_liters / 2.0) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Current Cart Items */}
                  {duty_free_cart.items.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      {duty_free_cart.items.map((ci, idx) => (
                        <div key={`${ci.sku}-${idx}`} className="flex items-center justify-between text-[11px]">
                          <div className="truncate pr-2">
                            <span className="mr-1">{ci.emoji}</span>
                            <span className="font-semibold text-slate-800">{ci.name}</span>
                            <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-purple-50 text-[#75479C] font-bold">
                              by {ci.added_by}
                            </span>
                          </div>
                          <span className="font-bold text-slate-900 shrink-0">
                            ₹{(ci.price_inr * ci.qty).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                      <button
                        onClick={() => {
                          void onCheckoutCart();
                          onTabChange('concierge');
                        }}
                        className="w-full mt-2 cymbal-gradient text-white text-xs font-bold py-2 rounded-xl cursor-pointer"
                      >
                        Prepare Express Checkout (₹{duty_free_summary.total_inr.toLocaleString('en-IN')})
                      </button>
                    </div>
                  )}
                </div>

                {/* Duty-Free Catalog Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  {(catalog?.duty_free || []).map((item) => (
                    <div
                      key={item.sku}
                      className="bg-white rounded-2xl p-3 border border-slate-200/80 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{item.image_emoji}</span>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-pink-50 text-[#BD3861]">
                            {item.category}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-900 mt-1.5 leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="flex items-baseline gap-1 mt-1">
                          <span className="text-xs font-extrabold text-slate-900">
                            ₹{item.price_inr.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] line-through text-slate-400">
                            ₹{item.mrp_inr.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => void onAddToCart(item.sku)}
                        className="mt-2.5 w-full text-[11px] font-bold py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#75479C] cursor-pointer"
                      >
                        + Add to Cart
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              /* Airside F&B Gate Delivery Catalog */
              <div className="space-y-2.5">
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 flex items-center gap-2.5">
                  <Coffee className="w-5 h-5 text-[#0B74B0] shrink-0" />
                  <div className="text-[11px] text-slate-700">
                    Direct airside delivery to <strong>{flight.gate}</strong>. Runners dynamically reroute if live flight operations change your gate.
                  </div>
                </div>
                {(catalog?.fnb || []).map((item) => (
                  <div
                    key={item.item_id}
                    className="bg-white rounded-2xl p-3 border border-slate-200/80 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl">{item.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 leading-snug">{item.name}</div>
                        <div className="text-[10px] text-slate-500 truncate">{item.outlet}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-extrabold text-slate-900">₹{item.price_inr}</span>
                          <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> {item.prep_mins}m prep
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        void onOrderFnb(item.item_id);
                        onTabChange('concierge');
                      }}
                      className="shrink-0 cymbal-gradient text-white text-[11px] font-bold px-3 py-2 rounded-xl cursor-pointer"
                    >
                      To Gate
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 5: CYMBAL REWARDS & CO-BRAND CARD ================= */}
        {activeTab === 'rewards' && (
          <div className="px-3.5 pt-3 space-y-3">
            {/* Cymbal One Co-Branded Credit Card Visual */}
            <div className="cymbal-card-gradient rounded-3xl p-4 text-white shadow-lg relative overflow-hidden">
              <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 blur-xl" />
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest opacity-85">
                  Cymbal One · Co-Brand Card
                </div>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-300/20 text-amber-200 border border-amber-300/30">
                  {persona.card.variant.toUpperCase()}
                </span>
              </div>
              <div className="mt-4 font-mono text-base tracking-widest font-semibold">
                4532 •••• •••• {persona.card.masked_number.slice(-4)}
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-[9px] uppercase opacity-75">Cardholder</div>
                  <div className="text-xs font-bold">{persona.name}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] uppercase opacity-75">Ecosystem Earn</div>
                  <div className="text-sm font-black text-amber-300">{persona.card.earn_rate_pct}% Points</div>
                </div>
              </div>
            </div>

            {/* Complimentary Airport Quotas */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-[#75479C]" /> Live Card Entitlements
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-purple-50/70 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 font-semibold">Cymbal Lounge Visits</div>
                  <div className="text-base font-black text-[#75479C]">
                    {persona.card.lounge_quota_remaining}
                    <span className="text-[11px] font-normal text-slate-400">
                      /{persona.card.lounge_quota_total}
                    </span>
                  </div>
                </div>
                <div className="bg-sky-50/70 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 font-semibold">Priority Assist Vouchers</div>
                  <div className="text-base font-black text-[#0B74B0]">
                    {persona.card.pranaam_vouchers_remaining} Free
                  </div>
                </div>
                <div className="bg-pink-50/70 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 font-semibold">Valet Parking</div>
                  <div className="text-base font-black text-[#BD3861]">
                    {persona.card.valet_vouchers_remaining} Free
                  </div>
                </div>
                <div className="bg-amber-50/70 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 font-semibold">Cymbal Points</div>
                  <div className="text-base font-black text-amber-700">
                    {persona.points_balance.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>

            {/* Points Ledger */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80">
              <div className="text-xs font-extrabold text-slate-900 mb-2">Recent Points & Perks Ledger</div>
              <div className="space-y-2">
                {state.systems.rewards_engine.ledger.map((row, i) => (
                  <div key={i} className="flex items-center justify-between text-[11px] pb-2 border-b border-slate-100 last:border-0 last:pb-0">
                    <div>
                      <div className="font-semibold text-slate-800">{row.label}</div>
                      <div className="text-[10px] text-slate-400">{row.time}</div>
                    </div>
                    <span
                      className={`font-bold ${
                        row.type === 'burn'
                          ? 'text-rose-600'
                          : row.type === 'perk'
                          ? 'text-[#75479C]'
                          : 'text-emerald-600'
                      }`}
                    >
                      {row.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* ================= TAB 6: INTERACTIVE INDOOR TERMINAL WAYFINDER ================= */}
        {activeTab === 'map' && (
          <IndoorWayfinder
            state={state}
            initialDestinationId={mapTargetPoiId}
            onClose={() => {
              setMapTargetPoiId(null);
              onTabChange('home');
            }}
            onAskConcierge={(prompt) => {
              onTabChange('concierge');
              void onSendChat(prompt);
            }}
            onOpenDutyFree={() => {
              setDutyFreeSection('dutyfree');
              onTabChange('dutyfree');
            }}
          />
        )}
      </div>

      {/* Authentic Cymbal One Docked Bottom Navigation + Center Gemini Concierge / Live Call Orb */}
      <div className="absolute bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-2 pt-1.5 pb-2.5 flex items-end justify-around z-30">
        {[
          { id: 'home' as MobileTab, label: 'Home', icon: Home },
          { id: 'trips' as MobileTab, label: 'My Trips', icon: Briefcase, badge: bookings.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center min-w-[54px] cursor-pointer ${
                active ? 'text-[#75479C]' : 'text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge ? (
                  <span className="absolute -top-1 -right-2 bg-[#BD3861] text-white text-[9px] font-bold px-1 rounded-full">
                    {tab.badge}
                  </span>
                ) : null}
              </div>
              <span className="text-[10px] font-bold mt-0.5">{tab.label}</span>
            </button>
          );
        })}

        {/* Center Floating Gemini Concierge Orb — Opens Concierge, and starts Live Voice Call when already on Concierge! */}
        <button
          onClick={() => {
            if (activeTab === 'concierge') {
              setVoiceOpen(true);
            } else {
              onTabChange('concierge');
            }
          }}
          className="relative -mt-6 flex flex-col items-center cursor-pointer group"
          title={activeTab === 'concierge' ? 'Start Gemini Live Voice Call' : 'Open Gemini Concierge'}
        >
          <div
            className={`w-13 h-13 rounded-full cymbal-gradient text-white flex items-center justify-center shadow-lg shadow-purple-700/35 ring-4 ring-white transition-transform group-active:scale-95 ${
              activeTab === 'concierge' ? 'scale-105 ring-purple-200' : ''
            }`}
          >
            {activeTab === 'concierge' ? (
              <Mic className="w-6 h-6 animate-pulse" />
            ) : (
              <Sparkles className="w-6 h-6" />
            )}
          </div>
          {pendingProposals.length > 0 && (
            <span className="absolute -top-1 right-0 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center ring-2 ring-white">
              {pendingProposals.length}
            </span>
          )}
          <span
            className={`text-[10px] font-extrabold mt-0.5 ${
              activeTab === 'concierge' ? 'cymbal-text-gradient' : 'text-slate-600'
            }`}
          >
            {activeTab === 'concierge' ? 'Live Call' : 'Concierge'}
          </span>
        </button>

        {[
          { id: 'dutyfree' as MobileTab, label: 'Duty-Free', icon: ShoppingBag, badge: duty_free_summary.item_count },
          { id: 'rewards' as MobileTab, label: 'Rewards', icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center min-w-[54px] cursor-pointer ${
                active ? 'text-[#75479C]' : 'text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge ? (
                  <span className="absolute -top-1 -right-2 bg-[#0B74B0] text-white text-[9px] font-bold px-1 rounded-full">
                    {tab.badge}
                  </span>
                ) : null}
              </div>
              <span className="text-[10px] font-bold mt-0.5">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live Gemini Voice Overlay */}
      <LiveVoiceModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        state={state}
        onApproveProposal={onApproveProposal}
      />

      {/* Authentic In-Phone WhatsApp Business Channel Overlay (Option A) */}
      {whatsAppOpen && (
        <WhatsAppView
          whatsapp={whatsapp}
          onReply={onWhatsAppReply}
          onBackToApp={() => setWhatsAppOpen(false)}
          onOpenWayfinder={(poiId) => {
            setWhatsAppOpen(false);
            setMapTargetPoiId(poiId);
            onTabChange('map');
          }}
        />
      )}
    </div>
  );
};
