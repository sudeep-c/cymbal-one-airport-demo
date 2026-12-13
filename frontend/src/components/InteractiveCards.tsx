import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  QrCode,
  Clock,
  Award,
  Loader2,
} from 'lucide-react';
import type { BookingPass, Proposal } from '../types';

interface ProposalCardProps {
  proposal: Proposal;
  pointsBalance: number;
  onApprove: (proposalId: string, burnPoints?: number, selectedIndices?: number[]) => Promise<void>;
  compact?: boolean;
}

export const ProposalCard: React.FC<ProposalCardProps> = ({
  proposal,
  pointsBalance,
  onApprove,
  compact = false,
}) => {
  const [selectedSet, setSelectedSet] = useState<Set<number>>(
    () => new Set(proposal.items.map((_, idx) => idx))
  );
  const [useMaxPoints, setUseMaxPoints] = useState(proposal.points_burned > 0);
  const [submitting, setSubmitting] = useState(false);

  const isApproved = proposal.status === 'APPROVED';

  const toggleItem = (idx: number) => {
    if (isApproved) return;
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectedIndices = Array.from(selectedSet).sort((a, b) => a - b);
  const activeItems = isApproved
    ? proposal.items.filter((i) => i.selected !== false)
    : proposal.items.filter((_, idx) => selectedSet.has(idx));

  const dynamicGross = isApproved
    ? proposal.gross_inr
    : activeItems.reduce((acc, item) => acc + item.price_inr, 0);
  const dynamicSavings = isApproved
    ? proposal.perks_savings_inr
    : activeItems.reduce((acc, item) => acc + (item.perk_savings_inr || 0), 0);

  const maxBurnable = Math.min(pointsBalance, dynamicGross * 4);
  const activeBurn = isApproved
    ? proposal.points_burned
    : useMaxPoints
    ? maxBurnable
    : 0;
  const ptsDiscount = isApproved
    ? proposal.points_discount_inr
    : Math.min(dynamicGross, Math.floor(activeBurn / 4));
  const displayNet = isApproved
    ? proposal.net_payable_inr
    : Math.max(0, dynamicGross - ptsDiscount);

  const handleConfirm = async () => {
    if (isApproved || submitting || selectedIndices.length === 0) return;
    setSubmitting(true);
    try {
      await onApprove(proposal.proposal_id, activeBurn, selectedIndices);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border overflow-hidden shadow-sm transition-all ${
        isApproved
          ? 'bg-emerald-50/70 border-emerald-200'
          : 'bg-white border-purple-200/80 shadow-purple-900/5'
      }`}
    >
      {/* Header */}
      <div
        className={`px-3.5 py-2.5 flex items-center justify-between ${
          isApproved ? 'bg-emerald-600 text-white' : 'cymbal-gradient text-white'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold opacity-90">
            {isApproved ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed & Dispatched
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5" /> Action Required · Select & Approve
              </>
            )}
          </div>
          <div className="font-bold text-[13px] leading-snug truncate mt-0.5">{proposal.title}</div>
          {!compact && <div className="text-[11px] opacity-85 truncate">{proposal.subtitle}</div>}
        </div>
        {dynamicSavings > 0 && (
          <div className="shrink-0 ml-2 bg-white/20 backdrop-blur-sm px-2 py-1 rounded-lg text-right">
            <div className="text-[9px] uppercase font-semibold opacity-90">Saved</div>
            <div className="text-xs font-extrabold">₹{dynamicSavings.toLocaleString('en-IN')}</div>
          </div>
        )}
      </div>

      {/* Line Items with Individual Selection Checkboxes */}
      <div className="p-3 space-y-2">
        {proposal.items.map((item, idx) => {
          const checked = isApproved ? item.selected !== false : selectedSet.has(idx);
          return (
            <label
              key={`${item.title}-${idx}`}
              className={`flex items-start justify-between gap-2 pb-2 border-b border-slate-100 last:border-0 last:pb-0 transition-opacity ${
                isApproved ? '' : 'cursor-pointer'
              } ${checked ? 'opacity-100' : 'opacity-45'}`}
            >
              <div className="flex items-start gap-2 min-w-0">
                {!isApproved && (
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(idx)}
                    className="mt-0.5 w-4 h-4 accent-[#75479C] rounded shrink-0 cursor-pointer"
                  />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold text-slate-800 leading-tight ${
                      !checked ? 'line-through text-slate-400' : ''
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-snug mt-0.5">{item.subtitle}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-50 text-[#75479C]">
                      <Sparkles className="w-2.5 h-2.5" />
                      {item.badge}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                      <Clock className="w-2.5 h-2.5" />
                      {item.slot}
                    </span>
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                {!checked ? (
                  <span className="text-[10px] font-semibold text-slate-400">Removed</span>
                ) : item.price_inr === 0 ? (
                  <span className="text-xs font-extrabold text-emerald-600">₹0</span>
                ) : (
                  <span className="text-xs font-bold text-slate-900">
                    ₹{item.price_inr.toLocaleString('en-IN')}
                  </span>
                )}
                {checked && item.perk_savings_inr > 0 && (
                  <div className="text-[10px] line-through text-slate-400">
                    ₹{(item.price_inr + item.perk_savings_inr).toLocaleString('en-IN')}
                  </div>
                )}
              </div>
            </label>
          );
        })}

        {/* Points Burn Toggle (when payable > 0) */}
        {!isApproved && dynamicGross > 0 && maxBurnable > 0 && (
          <label className="flex items-center justify-between gap-2 bg-amber-50/80 border border-amber-200/70 rounded-xl px-2.5 py-2 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="text-[11px] text-amber-950 leading-tight">
                <span className="font-semibold">Burn {maxBurnable.toLocaleString('en-IN')} Cymbal Points</span>
                <span className="text-amber-700">
                  {' '}
                  (Save ₹{Math.min(dynamicGross, Math.floor(maxBurnable / 4)).toLocaleString('en-IN')})
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={useMaxPoints}
              onChange={(e) => setUseMaxPoints(e.target.checked)}
              className="w-4 h-4 accent-[#75479C] rounded"
            />
          </label>
        )}

        {/* Payment Summary + CTA */}
        <div className="pt-1.5 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1 text-[10px] text-slate-500">
              <CreditCard className="w-3 h-3 text-[#0B74B0]" />
              <span className="truncate max-w-[155px]">{proposal.payment_method}</span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-base font-extrabold text-slate-900">
                ₹{displayNet.toLocaleString('en-IN')}
              </span>
              {proposal.points_earned > 0 && (
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                  +{Math.round(displayNet * 0.03)} pts
                </span>
              )}
              {displayNet >= 2000 && !isApproved && (
                <span className="text-[9px] font-semibold text-[#0B74B0] bg-sky-50 px-1.5 py-0.5 rounded">
                  BNPL Ready
                </span>
              )}
            </div>
          </div>

          {isApproved ? (
            <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-2 rounded-xl">
              <CheckCircle2 className="w-4 h-4" /> Passes Live
            </div>
          ) : (
            <button
              onClick={handleConfirm}
              disabled={submitting || selectedIndices.length === 0}
              className="cymbal-gradient text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-md shadow-purple-900/20 hover:opacity-95 active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Confirming...
                </>
              ) : selectedIndices.length === 0 ? (
                <>Select an item</>
              ) : (
                <>Approve ({selectedIndices.length})</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/** Deterministic crisp SVG QR matrix so every pass looks authentically scannable */
const DeterministicQrSvg: React.FC<{ value: string }> = ({ value }) => {
  const size = 15;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: boolean[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const inFinder =
        (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
      if (inFinder) {
        const rr = r >= size - 4 ? r - (size - 4) : r;
        const cc = c >= size - 4 ? c - (size - 4) : c;
        return rr === 0 || rr === 3 || cc === 0 || cc === 3 || (rr >= 1 && rr <= 2 && cc >= 1 && cc <= 2);
      }
      const bit = ((hash >>> ((r * size + c) % 31)) ^ (r * 7 + c * 13)) & 1;
      return bit === 1;
    })
  );

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-20 h-20 rounded-lg bg-white p-1.5 border border-slate-200">
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={0.92} height={0.92} rx={0.15} fill="#0F172A" /> : null
        )
      )}
    </svg>
  );
};

export const QrPassCard: React.FC<{ pass: BookingPass }> = ({ pass }) => {
  const [expanded, setExpanded] = useState(false);

  const statusColor =
    pass.status === 'EXTENDED' || pass.status === 'REROUTED' || pass.status === 'RESCHEDULED'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : pass.status === 'DISPATCHED' || pass.status === 'PREPARING'
      ? 'bg-purple-100 text-[#75479C] border-purple-200'
      : 'bg-emerald-100 text-emerald-800 border-emerald-200';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div
        onClick={() => setExpanded((e) => !e)}
        className="p-3.5 flex items-start justify-between gap-2.5 cursor-pointer hover:bg-slate-50/70 transition-colors"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusColor}`}>
              {pass.status}
            </span>
            <span className="text-[10px] font-mono text-slate-400">{pass.booking_id}</span>
          </div>
          <div className="text-[13px] font-bold text-slate-900 mt-1 leading-snug">{pass.title}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{pass.subtitle}</div>
          <div className="flex items-center gap-2 mt-1.5 text-[11px] font-medium text-[#0B74B0]">
            <Clock className="w-3 h-3" />
            <span>{pass.slot}</span>
          </div>
        </div>
        <button
          type="button"
          className="shrink-0 w-9 h-9 rounded-xl cymbal-gradient-soft flex items-center justify-center text-[#75479C]"
          title="Show QR Pass"
        >
          <QrCode className="w-4 h-4" />
        </button>
      </div>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-dashed border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
              Express Terminal QR Token
            </div>
            <div className="text-xs font-mono font-bold text-slate-800 mt-0.5">{pass.qr_code}</div>
            <div className="text-[11px] text-slate-500 mt-1">{pass.covered_by}</div>
            <div className="text-[11px] font-bold text-slate-900 mt-0.5">
              {pass.price_inr === 0 ? 'Complimentary (₹0)' : `Paid ₹${pass.price_inr.toLocaleString('en-IN')}`}
            </div>
          </div>
          <DeterministicQrSvg value={pass.qr_code} />
        </div>
      )}
    </div>
  );
};
