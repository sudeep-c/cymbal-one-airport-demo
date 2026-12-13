import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, Radio, Sparkles, Send } from 'lucide-react';
import { getWsUrl, PcmAudioPlayer, PcmMicRecorder } from '../api';
import type { EcosystemState } from '../types';
import { ProposalCard } from './InteractiveCards';

interface LiveVoiceModalProps {
  open: boolean;
  onClose: () => void;
  state: EcosystemState;
  onApproveProposal: (proposalId: string, burnPoints?: number, selectedIndices?: number[]) => Promise<void>;
}

const VOICE_DEMO_PROMPTS: Record<string, string[]> = {
  rohan: [
    'Check my flight status and what happens if there is a delay.',
    'Yes, approve the pending recovery plan right now.',
    'Find a luxury perfume gift under 12,000 rupees at Mumbai Duty Free.',
  ],
  priya: [
    'Hi Gemini, aaj raat hum Emirates 507 se Dubai ja rahe hain, mere elderly parents bhi saath hain. Please unke liye wheelchair Priority Assist escort, valet parking, aur hum teeno ka co-brand lounge access check karke bundle bana do.',
    'Haan, bilkul—please approve aur book kar do abhi!',
    'Hamare shared Duty-Free cart ke liye kuch achhe Swiss chocolates suggest karo.',
  ],
  vikram: [
    'How much dwell time do I have before boarding and how bad is security?',
    'Approve the fast track and gate coffee order now.',
  ],
};

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  open,
  onClose,
  state,
  onApproveProposal,
}) => {
  const [status, setStatus] = useState<'connecting' | 'ready' | 'listening' | 'speaking' | 'error'>('connecting');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [inputTranscript, setInputTranscript] = useState('');
  const [outputTranscript, setOutputTranscript] = useState('');
  const [modelName, setModelName] = useState('Google Gemini Live');
  const [quickInput, setQuickInput] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const recorderRef = useRef<PcmMicRecorder | null>(null);

  useEffect(() => {
    if (!open) return;

    setStatus('connecting');
    setInputTranscript('');
    setOutputTranscript('Connecting to Google Gemini Live Voice...');
    setMicError(null);

    const player = new PcmAudioPlayer();
    playerRef.current = player;

    const ws = new WebSocket(getWsUrl('/ws/live-voice'));
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('ready');
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'ready') {
          setModelName('Google Gemini Live');
          setStatus('ready');
          setOutputTranscript(
            `Live Voice ready! Tap the mic to speak in English or Hinglish—or tap a quick voice prompt below to hear Gemini Live respond.`
          );
        } else if (msg.type === 'input_transcript') {
          setInputTranscript((prev) => (msg.finished ? msg.text : (prev + ' ' + msg.text).trim()));
        } else if (msg.type === 'output_transcript') {
          setStatus('speaking');
          setOutputTranscript((prev) =>
            msg.finished || prev.startsWith('Live Voice ready!') || prev.startsWith('Connecting')
              ? msg.text
              : prev + msg.text
          );
        } else if (msg.type === 'audio' && msg.data) {
          setStatus('speaking');
          player.playBase64Pcm(msg.data);
        } else if (msg.type === 'turn_complete') {
          setStatus((s) => (micActive ? 'listening' : 'ready'));
        } else if (msg.type === 'interrupted') {
          player.stop();
          setStatus(micActive ? 'listening' : 'ready');
        } else if (msg.type === 'error') {
          setStatus('error');
          setOutputTranscript(`Live Voice error: ${msg.message}`);
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onerror = () => {
      setStatus('error');
      setOutputTranscript('Could not reach Gemini Live WebSocket. Check backend server.');
    };

    return () => {
      recorderRef.current?.stop();
      player.stop();
      ws.close();
      wsRef.current = null;
      setMicActive(false);
    };
  }, [open]);

  const toggleMic = async () => {
    if (micActive) {
      recorderRef.current?.stop();
      setMicActive(false);
      setStatus('ready');
      wsRef.current?.send(JSON.stringify({ type: 'end_audio' }));
      return;
    }

    setMicError(null);
    try {
      const rec = new PcmMicRecorder();
      recorderRef.current = rec;
      setInputTranscript('');
      setOutputTranscript('');
      await rec.start((chunk) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(chunk);
        }
      });
      setMicActive(true);
      setStatus('listening');
    } catch (err) {
      setMicError(
        'Microphone unavailable in this browser context. Use the spoken-prompt chips below to hear live Gemini Native Audio!'
      );
      console.warn('Mic error:', err);
    }
  };

  const sendSpokenText = (text: string) => {
    const clean = text.trim();
    if (!clean || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setInputTranscript(clean);
    setOutputTranscript('');
    setStatus('speaking');
    wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
    setQuickInput('');
  };

  if (!open) return null;

  const pendingProposals = state.proposals.filter((p) => p.status === 'PENDING_APPROVAL');
  const demoPrompts = VOICE_DEMO_PROMPTS[state.persona.id] || VOICE_DEMO_PROMPTS.rohan;

  return (
    <div className="absolute inset-0 z-50 bg-slate-950/95 backdrop-blur-xl text-white flex flex-col">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <div className="text-xs font-bold tracking-wide">CYMBAL ONE · GEMINI LIVE VOICE</div>
            <div className="text-[10px] font-mono text-slate-400">
              {modelName} · Indian English (en-IN)
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 flex flex-col items-center">
        {/* Animated Cymbal Live Orb */}
        <div className="relative my-3 flex items-center justify-center">
          <div
            className={`w-28 h-28 rounded-full cymbal-gradient blur-xl opacity-50 transition-transform duration-500 ${
              status === 'speaking' || status === 'listening' ? 'scale-125' : 'scale-95'
            }`}
          />
          <button
            onClick={toggleMic}
            className="absolute w-24 h-24 rounded-full cymbal-gradient shadow-2xl shadow-purple-500/40 flex flex-col items-center justify-center border-2 border-white/30 active:scale-95 transition-transform cursor-pointer"
          >
            {status === 'speaking' ? (
              <div className="flex items-end gap-1 h-8">
                {[0.1, 0.25, 0.4, 0.15, 0.35].map((delay, i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${delay}s` }}
                    className="w-1.5 h-7 rounded-full bg-white voice-bar"
                  />
                ))}
              </div>
            ) : micActive ? (
              <Mic className="w-8 h-8 text-white animate-pulse" />
            ) : (
              <MicOff className="w-7 h-7 text-white/90" />
            )}
            <span className="text-[9px] font-bold uppercase tracking-wider mt-1.5 opacity-90">
              {status === 'speaking'
                ? 'Speaking'
                : micActive
                ? 'Listening'
                : status === 'connecting'
                ? 'Connecting'
                : 'Tap Mic'}
            </span>
          </button>
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-sky-200 mb-3">
          {status === 'speaking' ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-pink-300" /> Streaming Natural Indian English Voice
            </>
          ) : (
            <>
              <Radio className="w-3.5 h-3.5 text-emerald-300" /> Indian English & Hinglish · Hands-Free
            </>
          )}
        </div>

        {micError && (
          <div className="w-full text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3 py-2 mb-3">
            {micError}
          </div>
        )}

        {/* Live Transcripts */}
        <div className="w-full space-y-2.5 mb-3">
          {inputTranscript && (
            <div className="bg-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-slate-200">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold mb-0.5">
                {state.persona.first_name} (Voice)
              </div>
              {inputTranscript}
            </div>
          )}
          {outputTranscript && (
            <div className="bg-gradient-to-br from-[#0B74B0]/25 via-[#75479C]/25 to-[#BD3861]/25 border border-white/15 rounded-2xl px-3.5 py-2.5 text-xs text-white leading-relaxed">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-pink-200 font-semibold mb-0.5">
                <Sparkles className="w-3 h-3" /> Gemini Live Concierge
              </div>
              {outputTranscript}
            </div>
          )}
        </div>

        {/* Synchronized Pending HITL Cards inside Live Voice! */}
        {pendingProposals.length > 0 && (
          <div className="w-full space-y-2.5 mb-3 text-slate-900">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-emerald-300">
              Synchronized Action Card (Tap or say “Yes, approve it”)
            </div>
            {pendingProposals.slice(-1).map((p) => (
              <ProposalCard
                key={p.proposal_id}
                proposal={p}
                pointsBalance={state.persona.points_balance}
                onApprove={onApproveProposal}
                compact
              />
            ))}
          </div>
        )}

        {/* Quick Spoken Prompts (Ideal for Demo Room Audio Test) */}
        <div className="w-full mt-auto pt-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
            Instant Live-Voice Demo Triggers (Plays Native Audio)
          </div>
          <div className="space-y-1.5">
            {demoPrompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => sendSpokenText(prompt)}
                className="w-full text-left text-[11px] bg-white/8 hover:bg-white/15 border border-white/10 rounded-xl px-3 py-2 text-slate-200 transition-colors cursor-pointer"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Text-to-Live-Audio Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendSpokenText(quickInput);
        }}
        className="p-3 border-t border-white/10 flex items-center gap-2 bg-slate-900/90"
      >
        <input
          value={quickInput}
          onChange={(e) => setQuickInput(e.target.value)}
          placeholder="Or type to hear Gemini Live Audio reply..."
          className="flex-1 bg-white/10 text-white placeholder:text-slate-400 text-xs rounded-xl px-3 py-2.5 outline-none border border-white/10 focus:border-purple-400"
        />
        <button
          type="submit"
          className="cymbal-gradient w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4 text-white" />
        </button>
      </form>
    </div>
  );
};
