import type { CatalogResponse, EcosystemState, HealthResponse, Proposal, WayfinderLink } from './types';

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  return res.json();
}

export async function fetchState(): Promise<EcosystemState> {
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error(`Failed to fetch state: ${res.status}`);
  return res.json();
}

export async function fetchCatalog(): Promise<CatalogResponse> {
  const res = await fetch('/api/catalog');
  if (!res.ok) throw new Error(`Failed to fetch catalog: ${res.status}`);
  return res.json();
}

export async function switchPersona(personaId: 'rohan' | 'priya' | 'vikram'): Promise<EcosystemState> {
  const res = await fetch(`/api/persona/${personaId}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to switch persona: ${res.status}`);
  return res.json();
}

export async function resetDemo(): Promise<EcosystemState> {
  const res = await fetch('/api/reset', { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to reset demo: ${res.status}`);
  return res.json();
}

export async function triggerSignal(signalType: string): Promise<{ result: unknown; state: EcosystemState }> {
  const res = await fetch(`/api/signals/${signalType}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to trigger signal: ${res.status}`);
  return res.json();
}

export async function triggerSupplyChainEvent(
  eventType: string,
  targetId?: string
): Promise<{ result: unknown; state: EcosystemState }> {
  const qs = targetId ? `?target_id=${encodeURIComponent(targetId)}` : '';
  const res = await fetch(`/api/supply-chain/${eventType}${qs}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to trigger supply chain event: ${res.status}`);
  return res.json();
}

export async function triggerTerminalOps(
  action: 'simulate_congestion' | 'execute_playbook'
): Promise<{ result: unknown; state: EcosystemState }> {
  const res = await fetch(`/api/terminal-ops/${action}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed terminal ops action: ${res.status}`);
  return res.json();
}

export async function sendWhatsAppReply(
  actionId: string,
  text = ''
): Promise<{ state: EcosystemState }> {
  const res = await fetch('/api/whatsapp/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action_id: actionId, text }),
  });
  if (!res.ok) throw new Error(`Failed WhatsApp reply: ${res.status}`);
  return res.json();
}

export async function dismissWhatsAppBanner(): Promise<EcosystemState> {
  const res = await fetch('/api/whatsapp/dismiss-banner', { method: 'POST' });
  if (!res.ok) throw new Error(`Failed dismiss banner: ${res.status}`);
  return res.json();
}

export async function sendShareCartWhatsApp(): Promise<EcosystemState> {
  const res = await fetch('/api/whatsapp/share-cart', { method: 'POST' });
  if (!res.ok) throw new Error(`Failed WhatsApp share cart: ${res.status}`);
  return res.json();
}

export async function approveProposal(
  proposalId: string,
  burnPoints?: number,
  selectedIndices?: number[]
): Promise<{ result: Record<string, unknown>; state: EcosystemState }> {
  const payload: Record<string, unknown> = {};
  if (burnPoints !== undefined) payload.burn_points = burnPoints;
  if (selectedIndices !== undefined) payload.selected_indices = selectedIndices;
  const res = await fetch(`/api/proposals/${proposalId}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to approve proposal: ${res.status}`);
  return res.json();
}

export async function addToCart(sku: string, qty = 1): Promise<{ result: unknown; state: EcosystemState }> {
  const res = await fetch('/api/cart/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sku, qty }),
  });
  if (!res.ok) throw new Error(`Failed to add to cart: ${res.status}`);
  return res.json();
}

export async function checkoutCart(): Promise<{ result: Proposal; state: EcosystemState }> {
  const res = await fetch('/api/cart/checkout', { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to checkout cart: ${res.status}`);
  return res.json();
}

export async function orderFnb(itemId: string): Promise<{ result: Proposal; state: EcosystemState }> {
  const res = await fetch(`/api/fnb/order/${itemId}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to order F&B: ${res.status}`);
  return res.json();
}

export async function sendChat(
  message: string,
  imageBase64?: string,
  imageMimeType?: string,
  imageLabel?: string
): Promise<{ reply: string; new_proposals: Proposal[]; wayfinder_link?: WayfinderLink | null; state: EcosystemState }> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      image_base64: imageBase64 ?? null,
      image_mime_type: imageMimeType ?? 'image/png',
      image_label: imageLabel ?? null,
    }),
  });
  if (!res.ok) throw new Error(`Chat error: ${res.status}`);
  return res.json();
}

export function getWsUrl(path: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}

/**
 * Generates realistic synthetic PNG images on an HTML5 canvas so presenters
 * can demonstrate real Gemini Multimodal Vision with 1 click (in addition to
 * uploading any real photo from disk/camera).
 */
export function generateSampleImage(kind: 'boarding_pass' | 'perfume_gift'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'boarding_pass') {
    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, '#0B74B0');
    grad.addColorStop(0.55, '#75479C');
    grad.addColorStop(1, '#BD3861');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 88);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('BOARDING PASS · METRO INTL (T1)', 28, 44);
    ctx.font = '16px sans-serif';
    ctx.fillText('CYMBAL AIRPORTS · BIOMETRIC PRIORITY', 28, 70);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('NMI  ✈  SIN', 28, 160);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#75479C';
    ctx.fillText('FLIGHT: SQ 423', 380, 145);
    ctx.fillStyle = '#334155';
    ctx.font = '18px sans-serif';
    ctx.fillText('TERMINAL: Metro Terminal 1 Intl', 28, 205);
    ctx.fillText('GATE: Gate 19   |   BOARDING: 22:55', 28, 240);
    ctx.fillText('DEPARTURE: 23:40   |   SEAT: 14A (Business)', 28, 275);
    ctx.fillText('PASSENGER: MALHOTRA / ROHAN', 28, 315);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, '#FAF5FF');
    grad.addColorStop(1, '#FCE7F3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 360);

    // Draw a stylized luxury fragrance bottle
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(265, 52, 110, 48); // Cap
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(285, 100, 70, 18); // Neck
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.fillRect(225, 118, 190, 205);
    ctx.strokeRect(225, 118, 190, 205);

    // Label on bottle
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.fillRect(248, 160, 144, 120);
    ctx.strokeRect(248, 160, 144, 120);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px serif';
    ctx.textAlign = 'center';
    ctx.fillText('LONDON LUXURY', 320, 194);
    ctx.font = '14px sans-serif';
    ctx.fillText('WOOD SAGE & SEA SALT', 320, 222);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText('COLOGNE · 100 ML', 320, 248);
    ctx.fillText('DUTY-FREE GIFT WISHLIST', 320, 344);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Lightweight 24kHz PCM streaming player for Gemini Live Native Audio.
 */
export class PcmAudioPlayer {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: 24000 });
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playBase64Pcm(b64: string): void {
    const ctx = this.ensureContext();
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime + 0.02, this.nextStartTime);
    src.start(startAt);
    this.nextStartTime = startAt + buffer.duration;
  }

  stop(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.nextStartTime = 0;
    }
  }
}

/**
 * Captures browser microphone at 16kHz 16-bit PCM mono and delivers chunks via callback.
 */
export class PcmMicRecorder {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  async start(onPcmChunk: (chunk: ArrayBuffer) => void): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.ctx = new AudioContext();
    const inputRate = this.ctx.sampleRate;
    const targetRate = 16000;
    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.processor = this.ctx.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      // Downsample to 16kHz PCM16
      const ratio = inputRate / targetRate;
      const outLen = Math.max(1, Math.floor(input.length / ratio));
      const out = new Int16Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const s = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)] || 0));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      onPcmChunk(out.buffer);
    };

    this.source.connect(this.processor);
    this.processor.connect(this.ctx.destination);
  }

  stop(): void {
    this.processor?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.ctx) void this.ctx.close();
    this.processor = null;
    this.source = null;
    this.stream = null;
    this.ctx = null;
  }
}
