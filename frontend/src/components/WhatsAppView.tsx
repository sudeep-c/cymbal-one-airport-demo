import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCheck,
  MapPin,
  QrCode,
  Send,
} from 'lucide-react';
import type { WhatsAppState } from '../types';

interface WhatsAppViewProps {
  whatsapp: WhatsAppState;
  onReply: (actionId: string, text?: string) => Promise<void>;
  onBackToApp: () => void;
  onOpenWayfinder: (poiId: string) => void;
}

const MiniQrSvg: React.FC<{ value: string }> = ({ value }) => {
  const size = 13;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const finder = (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (finder) return true;
      return (((hash >>> ((r * size + c) % 31)) ^ (r * 5 + c * 11)) & 1) === 1;
    })
  );
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-16 h-16 bg-white p-1 rounded-lg border border-slate-200 shrink-0">
      {cells.map((row, r) =>
        row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width={0.9} height={0.9} fill="#111827" /> : null))
      )}
    </svg>
  );
};

export const WhatsAppView: React.FC<WhatsAppViewProps> = ({
  whatsapp,
  onReply,
  onBackToApp,
  onOpenWayfinder,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [whatsapp.messages.length]);

  const handleAction = async (actionId: string, text = '') => {
    if (sending) return;
    setSending(true);
    try {
      await onReply(actionId, text);
    } finally {
      setSending(false);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || sending) return;
    setInput('');
    await handleAction('', clean);
  };

  const renderFormatted = (text: string) =>
    text.split('\n').map((line, i) => {
      const html = line
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/`(.*?)`/g, '<code class="font-mono text-[10px] bg-black/5 px-1 rounded">$1</code>');
      return (
        <p
          key={i}
          className={line.trim() === '' ? 'h-1.5' : 'leading-snug'}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    });

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#EFEAE2]">
      {/* Top Return-to-Cymbal-One iOS Breadcrumb Bar */}
      <div className="bg-[#054D44] text-white px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold">
        <button
          onClick={onBackToApp}
          className="inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-full cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Cymbal One
        </button>
        <span className="text-[10px] opacity-80 font-mono">WhatsApp Business</span>
      </div>

      {/* Authentic WhatsApp Business Chat Header */}
      <div className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center gap-2.5 shadow-sm">
        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
          <span className="text-[10px] font-black cymbal-text-gradient">One</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold truncate">Cymbal One Official</span>
            <BadgeCheck className="w-4 h-4 text-emerald-300 shrink-0" />
          </div>
          <div className="text-[10px] text-emerald-100/90">Official Airport Concierge · Online</div>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3 py-3 space-y-2.5">
        <div className="mx-auto w-fit text-[10px] bg-[#FFF8C5] text-slate-700 px-3 py-1 rounded-lg shadow-2xs text-center">
          🔒 Messages synced with Cymbal One & Gemini Agent
        </div>

        {whatsapp.messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[89%] rounded-2xl shadow-xs overflow-hidden ${
                m.sender === 'user'
                  ? 'bg-[#D9FDD3] text-slate-900 rounded-tr-sm px-3 py-2'
                  : 'bg-white text-slate-800 rounded-tl-sm'
              }`}
            >
              <div className={m.sender === 'user' ? 'text-xs' : 'px-3 py-2.5 text-xs space-y-1'}>
                {renderFormatted(m.text)}

                {/* Inline QR Voucher / Pass Card inside WhatsApp */}
                {m.qr_code && (
                  <div className="mt-2.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#075E54] uppercase">
                        <QrCode className="w-3 h-3" /> Instant Digital Pass
                      </div>
                      <div className="text-[11px] font-extrabold text-slate-900 mt-0.5 leading-tight">
                        {m.qr_title || 'Cymbal Express Pass'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">{m.qr_code}</div>
                    </div>
                    <MiniQrSvg value={m.qr_code} />
                  </div>
                )}

                {/* Deep-Link into 3D Indoor Map */}
                {m.wayfinder_poi_id && (
                  <button
                    type="button"
                    onClick={() => onOpenWayfinder(m.wayfinder_poi_id!)}
                    className="mt-2 w-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold py-2 px-3 rounded-xl flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-300" /> Open 3D Indoor Map Route
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-sky-300" />
                  </button>
                )}

                <div className="flex items-center justify-end gap-1 mt-1 text-[9px] text-slate-400">
                  <span>{m.timestamp}</span>
                  {m.sender === 'user' && <CheckCheck className="w-3 h-3 text-sky-500" />}
                </div>
              </div>

              {/* Authentic WhatsApp Interactive Quick-Reply Buttons */}
              {m.sender === 'bot' && m.quick_replies && m.quick_replies.length > 0 && (
                <div className="border-t border-slate-200/80 divide-y divide-slate-200/70">
                  {m.quick_replies.map((qr) => (
                    <button
                      key={qr.id}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleAction(qr.id)}
                      className="w-full py-2.5 px-3 text-center text-[11px] font-bold text-[#008069] hover:bg-emerald-50/70 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* WhatsApp Input Bar */}
      <form
        onSubmit={handleSendText}
        className="p-2.5 bg-[#F0F2F5] border-t border-slate-200 flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Reply 1, 2, or message Cymbal One..."
          className="flex-1 bg-white rounded-full px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none border border-slate-200"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="w-9 h-9 rounded-full bg-[#008069] hover:bg-[#016B58] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
