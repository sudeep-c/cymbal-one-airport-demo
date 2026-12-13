import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, Loader2, Moon, Sun } from 'lucide-react';
import {
  addToCart,
  approveProposal,
  checkoutCart,
  dismissWhatsAppBanner,
  fetchCatalog,
  fetchHealth,
  fetchState,
  getWsUrl,
  orderFnb,
  resetDemo,
  sendChat,
  sendShareCartWhatsApp,
  sendWhatsAppReply,
  switchPersona,
  triggerSignal,
  triggerSupplyChainEvent,
  triggerTerminalOps,
} from './api';
import { MobileApp, type MobileTab } from './components/MobileApp';
import { SystemsConsole, type StageTheme } from './components/SystemsConsole';
import type { CatalogResponse, ChatMessage, EcosystemState } from './types';

function welcomeMessage(state: EcosystemState): ChatMessage {
  const { persona, flight } = state;
  return {
    id: `welcome-${persona.id}-${Date.now()}`,
    role: 'assistant',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    text: `Namaste **${persona.first_name}**! I'm your **Cymbal One Gemini Concierge** for **${flight.flight_number}** (${flight.origin} → ${flight.destination}) at **${flight.terminal}**.\n\nYou have **${flight.dwell_time_mins} mins** of dwell time and **${persona.card.lounge_quota_remaining} complimentary Cymbal Lounge visits** on your **${persona.card.variant} Card**. Talk to me via **Live Voice**, open the **Terminal Map**, scan a boarding pass/gift photo, or type below!`,
  };
}

export default function App() {
  const [state, setState] = useState<EcosystemState | null>(null);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [adcValid, setAdcValid] = useState<boolean | null>(null);
  const [mobileOnly, setMobileOnly] = useState(false);
  const [stageTheme, setStageTheme] = useState<StageTheme>('light');

  const wsRef = useRef<WebSocket | null>(null);

  const checkAuthHealth = useCallback(async () => {
    try {
      const h = await fetchHealth();
      setAdcValid(h.adc_valid);
    } catch {
      setAdcValid(null);
    }
  }, []);

  // Initial load + real-time WebSocket event subscription
  useEffect(() => {
    let mounted = true;

    Promise.all([fetchState(), fetchCatalog(), fetchHealth()])
      .then(([st, cat, h]) => {
        if (!mounted) return;
        setState(st);
        setCatalog(cat);
        setAdcValid(h.adc_valid);
        setMessages([welcomeMessage(st)]);
      })
      .catch((err) => console.error('Initial load error:', err));

    const connectWs = () => {
      const ws = new WebSocket(getWsUrl('/ws/events'));
      wsRef.current = ws;
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (mounted) setTimeout(connectWs, 2000);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'state_snapshot' && msg.payload) {
            setState(msg.payload);
          } else if (msg.type === 'adk_trace' && msg.payload) {
            setState((prev) =>
              prev ? { ...prev, traces: [msg.payload, ...prev.traces].slice(0, 40) } : prev
            );
          }
        } catch {
          // ignore
        }
      };
    };

    connectWs();
    return () => {
      mounted = false;
      wsRef.current?.close();
    };
  }, []);

  const handleSendChat = useCallback(
    async (text: string, imageBase64?: string, imageMime?: string, imageLabel?: string) => {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: now,
        imagePreview: imageBase64,
        imageLabel,
      };
      setMessages((prev) => [...prev, userMsg]);
      setChatLoading(true);
      try {
        const res = await sendChat(text, imageBase64, imageMime, imageLabel);
        setState(res.state);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            proposalIds: res.new_proposals.map((p) => p.proposal_id),
            wayfinderLink: res.wayfinder_link ?? null,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: `Could not reach Gemini Agent service: ${String(err)}`,
            timestamp: now,
          },
        ]);
      } finally {
        setChatLoading(false);
      }
    },
    []
  );

  const handleApproveProposal = useCallback(
    async (proposalId: string, burnPoints?: number, selectedIndices?: number[]) => {
      const res = await approveProposal(proposalId, burnPoints, selectedIndices);
      setState(res.state);
      const actions = (res.result?.executed_actions as string[] | undefined) || [];
      if (actions.length > 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            role: 'assistant',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            text: `✅ **Confirmed & Dispatched!**\n${actions.map((a) => `• ${a}`).join('\n')}\n\nYour digital QR passes are now live in **My Trips**.`,
          },
        ]);
      }
    },
    []
  );

  const handleSwitchPersona = useCallback(async (id: 'rohan' | 'priya' | 'vikram') => {
    const st = await switchPersona(id);
    setState(st);
    setMessages([welcomeMessage(st)]);
    setActiveTab('home');
  }, []);

  const handleReset = useCallback(async () => {
    const st = await resetDemo();
    setState(st);
    setMessages([welcomeMessage(st)]);
    setActiveTab('home');
  }, []);

  const handleTriggerSignal = useCallback(async (signalType: string) => {
    const res = await triggerSignal(signalType);
    setState(res.state);
    const alert = (res.result as { alert?: { title: string; message: string } })?.alert;
    if (alert) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sig-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: `🚨 **${alert.title}**\n${alert.message}`,
        },
      ]);
    }
  }, []);

  const handleTriggerSupplyChain = useCallback(async (eventType: string, targetId?: string) => {
    const res = await triggerSupplyChainEvent(eventType, targetId);
    setState(res.state);
    const alert = (res.result as { alert?: { title: string; message: string } })?.alert;
    if (alert) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sc-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: `⚡ **${alert.title}**\n${alert.message}`,
        },
      ]);
    }
  }, []);

  const handleTriggerTerminalOps = useCallback(
    async (action: 'simulate_congestion' | 'execute_playbook') => {
      const res = await triggerTerminalOps(action);
      setState(res.state);
    },
    []
  );

  const handleWhatsAppReply = useCallback(async (actionId: string, text = '') => {
    const res = await sendWhatsAppReply(actionId, text);
    setState(res.state);
  }, []);

  const handleDismissWhatsAppBanner = useCallback(async () => {
    const st = await dismissWhatsAppBanner();
    setState(st);
  }, []);

  const handleShareCartWhatsApp = useCallback(async () => {
    const st = await sendShareCartWhatsApp();
    setState(st);
  }, []);

  const handleAddToCart = useCallback(async (sku: string) => {
    const res = await addToCart(sku);
    setState(res.state);
  }, []);

  const handleCheckoutCart = useCallback(async () => {
    const res = await checkoutCart();
    setState(res.state);
  }, []);

  const handleOrderFnb = useCallback(async (itemId: string) => {
    const res = await orderFnb(itemId);
    setState(res.state);
  }, []);

  const isLight = stageTheme === 'light';
  const stageBgClass = isLight
    ? 'bg-[radial-gradient(circle_at_15%_18%,_rgba(11,116,176,0.18),_transparent_42%),radial-gradient(circle_at_85%_20%,_rgba(117,71,156,0.16),_transparent_42%),radial-gradient(circle_at_75%_88%,_rgba(189,56,97,0.15),_transparent_44%),linear-gradient(160deg,#F8FAFF_0%,#EEF2FA_52%,#F7F0F7_100%)]'
    : 'bg-[radial-gradient(circle_at_18%_18%,_rgba(11,116,176,0.32),_transparent_45%),radial-gradient(circle_at_82%_22%,_rgba(117,71,156,0.28),_transparent_45%),radial-gradient(circle_at_72%_85%,_rgba(189,56,97,0.24),_transparent_48%),linear-gradient(155deg,#0F172A_0%,#161A36_52%,#1D1530_100%)]';

  if (!state) {
    return (
      <div className={`min-h-screen ${stageBgClass} flex flex-col items-center justify-center gap-3`}>
        <div className="w-12 h-12 rounded-2xl cymbal-gradient flex items-center justify-center shadow-lg">
          <Loader2 className="w-6 h-6 animate-spin text-white" />
        </div>
        <div className={`text-sm font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
          Connecting to Cymbal One Gemini Agent...
        </div>
      </div>
    );
  }

  // Mobile-Only Keynote Showcase View (Curved Smartphone Frame on a Beautiful Gradient Stage)
  if (mobileOnly) {
    return (
      <div className={`min-h-screen w-full ${stageBgClass} flex flex-col items-center justify-center relative p-4 transition-all overflow-hidden`}>
        {/* Subtle decorative ambient blobs for keynote depth */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div
            className={`absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl ${
              isLight ? 'bg-sky-300/25' : 'bg-sky-500/15'
            }`}
          />
          <div
            className={`absolute -bottom-24 -right-24 w-[420px] h-[420px] rounded-full blur-3xl ${
              isLight ? 'bg-pink-300/25' : 'bg-pink-500/15'
            }`}
          />
        </div>

        {/* Minimal Floating Brand Badge (Top-Left on Desktop) */}
        <div
          className={`hidden md:flex fixed top-4 left-5 z-40 items-center gap-2.5 px-3.5 py-2 rounded-2xl backdrop-blur-md border shadow-sm ${
            isLight
              ? 'bg-white/75 border-white/80 text-slate-800'
              : 'bg-slate-900/65 border-white/10 text-white'
          }`}
        >
          <div className="bg-white rounded-lg px-2 py-0.5 shadow-2xs flex items-center gap-0.5">
            <span className="text-xs font-extrabold tracking-tight cymbal-text-gradient">cymbal</span>
            <span className="text-xs font-black text-slate-900">One</span>
          </div>
          <div className="leading-tight">
            <div className="text-[11px] font-extrabold">Agentic Airport Companion</div>
            <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-300'}`}>
              Powered by Google Gemini
            </div>
          </div>
        </div>

        {/* Floating Presenter Controls (Top-Right) */}
        <div className="fixed top-4 right-5 z-50 flex items-center gap-2">
          <button
            onClick={() => setStageTheme(isLight ? 'dark' : 'light')}
            className={`text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm backdrop-blur-md border cursor-pointer transition-colors ${
              isLight
                ? 'bg-white/80 border-white/90 text-slate-800 hover:bg-white'
                : 'bg-slate-900/75 border-white/15 text-white hover:bg-slate-800'
            }`}
          >
            {isLight ? <Moon className="w-4 h-4 text-[#75479C]" /> : <Sun className="w-4 h-4 text-amber-300" />}
            {isLight ? 'Dark Stage' : 'Light Stage'}
          </button>
          <button
            onClick={() => setMobileOnly(false)}
            className={`text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm backdrop-blur-md border cursor-pointer transition-colors ${
              isLight
                ? 'bg-white/80 border-white/90 text-slate-800 hover:bg-white'
                : 'bg-slate-900/75 border-white/15 text-white hover:bg-slate-800'
            }`}
          >
            <Monitor className="w-4 h-4 text-[#0B74B0]" /> Show Systems Console
          </button>
        </div>

        {/* Real small phones render fullscreen; desktop/tablet shows the curved phone frame */}
        <div className="sm:hidden w-full relative z-10">
          <MobileApp
            state={state}
            catalog={catalog}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            messages={messages}
            chatLoading={chatLoading}
            onSendChat={handleSendChat}
            onApproveProposal={handleApproveProposal}
            onAddToCart={handleAddToCart}
            onCheckoutCart={handleCheckoutCart}
            onOrderFnb={handleOrderFnb}
            onSimulateFamilyAdd={() => handleTriggerSignal('family_cart_add')}
            onWhatsAppReply={handleWhatsAppReply}
            onDismissWhatsAppBanner={handleDismissWhatsAppBanner}
            onShareCartWhatsApp={handleShareCartWhatsApp}
            fullscreen
          />
        </div>
        <div className="hidden sm:flex relative z-10 items-center justify-center">
          <MobileApp
            state={state}
            catalog={catalog}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            messages={messages}
            chatLoading={chatLoading}
            onSendChat={handleSendChat}
            onApproveProposal={handleApproveProposal}
            onAddToCart={handleAddToCart}
            onCheckoutCart={handleCheckoutCart}
            onOrderFnb={handleOrderFnb}
            onSimulateFamilyAdd={() => handleTriggerSignal('family_cart_add')}
            onWhatsAppReply={handleWhatsAppReply}
            onDismissWhatsAppBanner={handleDismissWhatsAppBanner}
            onShareCartWhatsApp={handleShareCartWhatsApp}
          />
        </div>
      </div>
    );
  }

  // Dual-Pane Executive Demo Layout: Authentic Mobile Phone Frame + Side-by-Side Live Airport Systems Console
  return (
    <div className={`min-h-screen w-full ${stageBgClass} flex items-center justify-center p-3 lg:p-5 transition-colors`}>
      {/* On real phones (< lg), render native fullscreen mobile app automatically */}
      <div className="lg:hidden w-full">
        <MobileApp
          state={state}
          catalog={catalog}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          messages={messages}
          chatLoading={chatLoading}
          onSendChat={handleSendChat}
          onApproveProposal={handleApproveProposal}
          onAddToCart={handleAddToCart}
          onCheckoutCart={handleCheckoutCart}
          onOrderFnb={handleOrderFnb}
          onSimulateFamilyAdd={() => handleTriggerSignal('family_cart_add')}
          onWhatsAppReply={handleWhatsAppReply}
          onDismissWhatsAppBanner={handleDismissWhatsAppBanner}
          onShareCartWhatsApp={handleShareCartWhatsApp}
          fullscreen
        />
      </div>

      {/* Desktop Dual-Pane Presentation Stage */}
      <div className="hidden lg:flex w-full max-w-[1620px] h-[calc(100vh-40px)] max-h-[860px] items-center gap-5">
        {/* Left: Authentic Cymbal One Interactive Mobile Phone */}
        <MobileApp
          state={state}
          catalog={catalog}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          messages={messages}
          chatLoading={chatLoading}
          onSendChat={handleSendChat}
          onApproveProposal={handleApproveProposal}
          onAddToCart={handleAddToCart}
          onCheckoutCart={handleCheckoutCart}
          onOrderFnb={handleOrderFnb}
          onSimulateFamilyAdd={() => handleTriggerSignal('family_cart_add')}
          onWhatsAppReply={handleWhatsAppReply}
          onDismissWhatsAppBanner={handleDismissWhatsAppBanner}
          onShareCartWhatsApp={handleShareCartWhatsApp}
        />

        {/* Right: 2-Screen Console (Airport Ops & ADK Trace + Terminal Ops, Sentiment & Supply Chain) */}
        <SystemsConsole
          state={state}
          wsConnected={wsConnected}
          adcValid={adcValid}
          onRecheckAuth={checkAuthHealth}
          theme={stageTheme}
          onToggleTheme={setStageTheme}
          onSwitchPersona={handleSwitchPersona}
          onTriggerSignal={handleTriggerSignal}
          onTriggerSupplyChain={handleTriggerSupplyChain}
          onTriggerTerminalOps={handleTriggerTerminalOps}
          onReset={handleReset}
          onToggleMobileOnly={() => setMobileOnly(true)}
        />
      </div>
    </div>
  );
}
