import React, { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  AlertTriangle,
  ArrowLeft,
  Armchair,
  Car,
  Compass,
  CornerUpRight,
  Footprints,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Utensils,
  Clock,
} from 'lucide-react';
import type { EcosystemState } from '../types';

interface IndoorWayfinderProps {
  state: EcosystemState;
  initialDestinationId?: string | null;
  onClose: () => void;
  onAskConcierge: (prompt: string) => void;
  onOpenDutyFree: () => void;
}

interface MapPoi {
  id: string;
  label: string;
  shortLabel: string;
  x: number;
  y: number;
  level: 'L4' | 'L3' | 'L2';
  kind: 'gate' | 'lounge' | 'dutyfree' | 'fnb' | 'security' | 'pranaam' | 'valet';
  meta: string;
  walkMins: number;
  distanceM: number;
  turnHint: string;
  actionLabel?: string;
  actionPrompt?: string;
}

export const IndoorWayfinder: React.FC<IndoorWayfinderProps> = ({
  state,
  initialDestinationId,
  onClose,
  onAskConcierge,
  onOpenDutyFree,
}) => {
  const { persona, flight, bookings, duty_free_cart, systems } = state;
  const isAmd = flight.airport_code === 'AMD_T1';
  const hasSenior = persona.travelers.some(
    (t) => t.type.toLowerCase().includes('senior') || t.type.toLowerCase().includes('wheelchair')
  );

  const [level, setLevel] = useState<'L4' | 'L3' | 'L2'>('L4');
  const [stepFree, setStepFree] = useState<boolean>(hasSenior);
  const [zoom, setZoom] = useState<number>(1);
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(initialDestinationId || null);

  useEffect(() => {
    if (initialDestinationId) {
      setSelectedPoiId(initialDestinationId);
      setLevel('L4');
    }
  }, [initialDestinationId]);

  const hasDutyFreeStop =
    bookings.some((b) => b.service_type === 'duty_free') || duty_free_cart.items.length > 0;
  const activeGateNum = flight.gate.replace(/[^0-9]/g, '') || '64';
  const isDelayedReroute = flight.status === 'DELAYED';
  const isSecuritySurge = flight.security_wait_mins >= 30;

  // Dynamic POIs synced with live AODB, Lounge One, Duty-Free, F&B, and Pranaam
  const pois: MapPoi[] = useMemo(() => {
    if (isAmd) {
      return [
        {
          id: 'security',
          label: 'AMD T1 Security & Biometric Lane',
          shortLabel: `Security ${flight.security_wait_mins}m`,
          x: 78,
          y: 242,
          level: 'L4',
          kind: 'security',
          meta: `Standard ${flight.security_wait_mins}m · Biometric ${flight.digiyatra_wait_mins}m`,
          walkMins: 2,
          distanceM: 90,
          turnHint: 'Proceed straight to Biometric Express Lane 2',
          actionLabel: 'Book Priority Fast-Track',
          actionPrompt: 'Book Priority Express Fast-Track to skip the security queue.',
        },
        {
          id: 'lounge',
          label: 'Cymbal Lounge (AMD T1)',
          shortLabel: 'Cymbal Lounge',
          x: 138,
          y: 168,
          level: 'L4',
          kind: 'lounge',
          meta: `${systems.lounge_one.occupancy_pct}% Occupancy · ${persona.card.lounge_quota_remaining} free card visits`,
          walkMins: 3,
          distanceM: 140,
          turnHint: 'Take Mezzanine Lift B on your left to Cymbal Lounge',
          actionLabel: 'Check Lounge Access',
          actionPrompt: 'Check my complimentary card access for Cymbal Lounge at Ahmedabad T1.',
        },
        {
          id: 'fnb',
          label: 'Third Wave Coffee & Tiffin Express',
          shortLabel: 'Dining Pier',
          x: 215,
          y: 146,
          level: 'L4',
          kind: 'fnb',
          meta: '7–8m prep · Direct Delivery to Gate 05 available',
          walkMins: 4,
          distanceM: 195,
          turnHint: 'Walk past Retail Arcade toward Third Wave Coffee',
          actionLabel: 'Order to Gate 05',
          actionPrompt: 'Order Third Wave Coffee & Avocado Toast delivered directly to Gate 05.',
        },
        {
          id: 'gate-05',
          label: `Boarding ${flight.gate} (${flight.flight_number})`,
          shortLabel: flight.gate,
          x: 294,
          y: 88,
          level: 'L4',
          kind: 'gate',
          meta: `${flight.airline} ${flight.flight_number} · ETD ${flight.estimated_departure}`,
          walkMins: flight.gate_walk_mins,
          distanceM: 310,
          turnHint: `Follow Concourse Corridor straight to ${flight.gate}`,
        },
        {
          id: 'valet',
          label: 'Cymbal Valet & Airport Cabs',
          shortLabel: 'Cabs & Valet',
          x: 180,
          y: 195,
          level: 'L2',
          kind: 'valet',
          meta: 'Curbside Arrival Pickup Zone · Express Sedan & Valet Bays',
          walkMins: 4,
          distanceM: 160,
          turnHint: 'Exit Arrivals Gate 2 toward Express Cab Bay',
          actionLabel: 'Check Arrival Cab',
          actionPrompt: 'Check my Mumbai arrival cab booking and timing.',
        },
      ];
    }

    // Mumbai CSMIA Terminal 2 Architectural Blueprint
    return [
      {
        id: 'pranaam',
        label: 'Priority Assist Desk + Buggy Bay',
        shortLabel: 'Assist Desk',
        x: 68,
        y: 266,
        level: 'L4',
        kind: 'pranaam',
        meta: `${systems.pranaam_dispatch.available_officers} Escort Officers ready · Wheelchair & electric buggy fleet`,
        walkMins: 3,
        distanceM: 110,
        turnHint: 'Meet your Escort Officer at T2 Departure Gate 4 Bay',
        actionLabel: 'Dispatch Priority Escort',
        actionPrompt: 'Book a Priority Meet & Greet escort with electric buggy assistance at Mumbai T2.',
      },
      {
        id: 'security',
        label: 'T2 Intl Security & Biometric Zone A',
        shortLabel: `Security ${flight.security_wait_mins}m`,
        x: 112,
        y: 214,
        level: 'L4',
        kind: 'security',
        meta: `Standard ${flight.security_wait_mins}m · Biometric ${flight.digiyatra_wait_mins}m`,
        walkMins: 4,
        distanceM: 155,
        turnHint: 'Use Biometric Fast Lane A (saves ~12 mins)',
        actionLabel: 'Beat Queue with Fast-Track',
        actionPrompt: 'Check security queue risk and offer Priority Fast-Track if needed.',
      },
      {
        id: 'lounge',
        label: 'Cymbal Lounge — East Wing (T2 Intl)',
        shortLabel: `East ${state.terminal_ops?.east_lounge_occ_pct ?? systems.lounge_one.occupancy_pct}%`,
        x: 136,
        y: 146,
        level: 'L4',
        kind: 'lounge',
        meta: `${state.terminal_ops?.east_lounge_occ_pct ?? systems.lounge_one.occupancy_pct}% Occ · ${state.terminal_ops?.east_lounge_wait_mins ?? 4}m entry wait`,
        walkMins: 4,
        distanceM: 180,
        turnHint: 'Take East Wing Escalator / Elevator Core C to Lounge Reception',
        actionLabel: 'Manage Lounge Pass',
        actionPrompt: 'Check my Cymbal Lounge East Wing eligibility and pass window.',
      },
      {
        id: 'west_lounge',
        label: 'West Wing Quiet Lounge (Alternate VIP)',
        shortLabel: `West ${state.terminal_ops?.west_lounge_occ_pct ?? 41}%`,
        x: 94,
        y: 112,
        level: 'L4',
        kind: 'lounge',
        meta: `Only ${state.terminal_ops?.west_lounge_occ_pct ?? 41}% Full · Zero Entry Queue · 4m walk from East Wing`,
        walkMins: 4,
        distanceM: 165,
        turnHint: 'Head West across Central Plaza Skybridge → West Wing Quiet Lounge (4m walk)',
        actionLabel: 'Check Quiet Lounge',
        actionPrompt: 'Tell me about the West Wing Quiet Lounge diversion pass.',
      },
      {
        id: 'dutyfree',
        label: 'Mumbai Duty-Free & Beauty Hall',
        shortLabel: 'Duty-Free',
        x: 202,
        y: 162,
        level: 'L4',
        kind: 'dutyfree',
        meta: `${duty_free_cart.items.length} item(s) in Share Cart · Fragrance, Spirits & Express Pickup`,
        walkMins: 6,
        distanceM: 240,
        turnHint: 'Walk straight along Central Retail Plaza to Beauty Hall Counter 3',
        actionLabel: 'Open Share Your Cart',
      },
      {
        id: 'fnb',
        label: 'Bombay Brasserie & Third Wave Pier',
        shortLabel: 'Dining Pier',
        x: 244,
        y: 120,
        level: 'L4',
        kind: 'fnb',
        meta: `${systems.fnb_kitchen.gate_runners_online} Gate Runners online · Delivery to ${flight.gate}`,
        walkMins: 5,
        distanceM: 210,
        turnHint: 'Follow East Pier Travelator past Duty-Free to Dining Court',
        actionLabel: 'Order to Gate',
        actionPrompt: `Suggest quick airside F&B delivered directly to ${flight.gate}.`,
      },
      {
        id: 'gate-64',
        label: 'Boarding Gate 64 (East Pier)',
        shortLabel: 'Gate 64',
        x: 266,
        y: 68,
        level: 'L4',
        kind: 'gate',
        meta:
          activeGateNum === '64'
            ? `ACTIVE GATE · ${flight.flight_number} (${flight.origin}→${flight.destination})`
            : isDelayedReroute
            ? 'PREVIOUS GATE — Reassigned by Flight Ops to Gate 72'
            : 'East Pier International Gate',
        walkMins: 7,
        distanceM: 320,
        turnHint: 'Follow East Pier Travelator North toward Gate 64',
      },
      {
        id: 'gate-68',
        label: 'Boarding Gate 68 (East Pier)',
        shortLabel: 'Gate 68',
        x: 310,
        y: 96,
        level: 'L4',
        kind: 'gate',
        meta:
          activeGateNum === '68'
            ? `ACTIVE GATE · ${flight.flight_number} (${flight.origin}→${flight.destination})`
            : 'East Pier International Widebody Gate',
        walkMins: 11,
        distanceM: 440,
        turnHint: 'Take East Pier Travelator straight past Dining Pier to Gate 68',
      },
      {
        id: 'gate-72',
        label: 'Boarding Gate 72 (Far East Pier)',
        shortLabel: 'Gate 72',
        x: 320,
        y: 152,
        level: 'L4',
        kind: 'gate',
        meta:
          activeGateNum === '72'
            ? `NEW ACTIVE GATE (Ops Rerouted) · ${flight.flight_number} · ETD ${flight.estimated_departure}`
            : 'Far East Pier International Gate',
        walkMins: 12,
        distanceM: 490,
        turnHint: 'Slight right after Duty-Free Zone B → East Pier Extension to Gate 72',
      },
      // Level 3
      {
        id: 'l3-retail',
        label: 'T2 Luxury Retail & Domestic Pier',
        shortLabel: 'Retail Plaza',
        x: 176,
        y: 158,
        level: 'L3',
        kind: 'dutyfree',
        meta: 'Croma Tech Zone, Travel Spa & Domestic Concourse (Level 3)',
        walkMins: 5,
        distanceM: 220,
        turnHint: 'Take Central Lift Core B down 1 floor to Level 3 Retail',
      },
      {
        id: 'l3-lounge-dom',
        label: 'Cymbal Lounge — Domestic T2 (L3)',
        shortLabel: 'Dom Lounge',
        x: 264,
        y: 118,
        level: 'L3',
        kind: 'lounge',
        meta: 'Occupancy 58% · Hot Buffet & Work Pods · Elevator Core C access',
        walkMins: 6,
        distanceM: 260,
        turnHint: 'Exit Lift Core C on Level 3, turn right to Domestic Lounge',
      },
      // Level 2
      {
        id: 'l2-valet',
        label: 'Cymbal Valet Lane 3 & Express Cabs',
        shortLabel: 'Valet & Cabs',
        x: 155,
        y: 188,
        level: 'L2',
        kind: 'valet',
        meta: `${persona.card.valet_vouchers_remaining} complimentary Card Valet perk(s) · P4 Pickup`,
        walkMins: 5,
        distanceM: 200,
        turnHint: 'Descend via Lift Core A to Level 2 P4 Express Valet Zone',
        actionLabel: 'Reserve Valet',
        actionPrompt: 'Reserve Cymbal Valet Parking at T2 using my card perk.',
      },
      {
        id: 'l2-baggage',
        label: 'Arrivals Hall & Baggage Carousels',
        shortLabel: 'Baggage Belts',
        x: 256,
        y: 140,
        level: 'L2',
        kind: 'security',
        meta: 'Live baggage carousel telemetry & Arrival Duty-Free express pickup',
        walkMins: 6,
        distanceM: 245,
        turnHint: 'Follow Arrivals signage down to Baggage Belts 1–10',
      },
    ];
  }, [isAmd, flight, systems, persona, duty_free_cart.items.length, activeGateNum, isDelayedReroute]);

  const visiblePois = pois.filter((p) => p.level === level);
  const activeGatePoi = visiblePois.find((p) => p.id === `gate-${activeGateNum}`);
  const selectedPoi =
    visiblePois.find((p) => p.id === selectedPoiId) || activeGatePoi || visiblePois[0];

  // Dynamic "You Are Here" position
  const userPos = isAmd
    ? { x: 64, y: 248, label: 'Security Entry' }
    : flight.journey_phase === 'AIRSIDE'
    ? { x: 136, y: 146, label: 'Cymbal Lounge' }
    : { x: 68, y: 266, label: 'Curbside Gate 4' };

  // Dynamic route draws directly to the selected destination POI!
  const targetPoi = selectedPoi || activeGatePoi || { x: 266, y: 68, walkMins: 7, distanceM: 320, id: 'gate-64' };

  const routePath = useMemo(() => {
    if (level !== 'L4') return '';
    if (isAmd) {
      if (targetPoi.id === 'lounge') return `M ${userPos.x} ${userPos.y} L 106 202 L ${targetPoi.x} ${targetPoi.y}`;
      if (targetPoi.id === 'fnb') return `M ${userPos.x} ${userPos.y} L 138 168 L ${targetPoi.x} ${targetPoi.y}`;
      return `M ${userPos.x} ${userPos.y} L 138 168 L 215 146 L ${targetPoi.x} ${targetPoi.y}`;
    }
    if (flight.journey_phase === 'AIRSIDE') {
      if (targetPoi.id === 'west_lounge') {
        return `M ${userPos.x} ${userPos.y} L 116 128 L ${targetPoi.x} ${targetPoi.y}`;
      }
      if (targetPoi.id === 'dutyfree') {
        return `M ${userPos.x} ${userPos.y} L 172 162 L ${targetPoi.x} ${targetPoi.y}`;
      }
      if (targetPoi.id === 'fnb') {
        return `M ${userPos.x} ${userPos.y} L 194 134 L ${targetPoi.x} ${targetPoi.y}`;
      }
      if (hasDutyFreeStop && targetPoi.kind === 'gate') {
        return `M ${userPos.x} ${userPos.y} L 202 162 L 244 120 L ${targetPoi.x} ${targetPoi.y}`;
      }
      return `M ${userPos.x} ${userPos.y} L 205 130 L ${targetPoi.x} ${targetPoi.y}`;
    }
    if (targetPoi.id === 'dutyfree') {
      return `M ${userPos.x} ${userPos.y} L 112 214 L 160 182 L ${targetPoi.x} ${targetPoi.y}`;
    }
    return `M ${userPos.x} ${userPos.y} L 112 214 L 136 146 L 202 162 L ${targetPoi.x} ${targetPoi.y}`;
  }, [level, isAmd, userPos.x, userPos.y, targetPoi.x, targetPoi.y, targetPoi.id, targetPoi.kind, flight.journey_phase, hasDutyFreeStop]);

  const displayWalkMins =
    (targetPoi.walkMins || flight.gate_walk_mins) +
    (hasDutyFreeStop && targetPoi.kind === 'gate' && !isAmd ? 2 : 0) +
    (stepFree ? 2 : 0);

  return (
    <div className="px-3 pt-2.5 pb-4 space-y-2.5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onClose}
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-[#75479C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="text-center">
          <div className="text-xs font-extrabold text-slate-900">Cymbal Indoor Wayfinder</div>
          <div className="text-[10px] text-slate-500">{flight.terminal}</div>
        </div>
        <button
          onClick={() => setStepFree((s) => !s)}
          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border cursor-pointer transition-all ${
            stepFree
              ? 'bg-[#75479C] text-white border-[#75479C] shadow-xs'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
          title="Toggle Step-Free Wheelchair / Priority Buggy Route"
        >
          <Accessibility className="w-3.5 h-3.5" />
          {stepFree ? 'Step-Free' : 'Walk'}
        </button>
      </div>

      {/* Quick Destination Pills (Jump straight to Gate, Duty-Free Perfume, Lounge, Dining) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: `gate-${activeGateNum}`, label: `✈ ${flight.gate}` },
          ...(!isAmd ? [{ id: 'west_lounge', label: '🌿 West Quiet Lounge (41%)' }] : []),
          ...(!isAmd ? [{ id: 'dutyfree', label: '✨ Duty-Free / Perfumes' }] : []),
          { id: 'lounge', label: '🛋 East Lounge' },
          { id: 'fnb', label: '☕ Dining Pier' },
          ...(!isAmd ? [{ id: 'pranaam', label: '🛡 Priority Buggy' }] : []),
        ].map((chip) => (
          <button
            key={chip.id}
            onClick={() => {
              setLevel('L4');
              setSelectedPoiId(chip.id);
            }}
            className={`shrink-0 text-[10px] font-bold px-2.5 py-1.5 rounded-full border transition-all cursor-pointer ${
              selectedPoi?.id === chip.id
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Apple Maps / AllTrails Inspired 3D Architectural Terminal Map Container */}
      <div className="rounded-[26px] border border-slate-200/90 shadow-md overflow-hidden relative bg-[#E8ECF2]">
        {/* Apple Maps Style Floating Dark Turn-by-Turn Banner */}
        {selectedPoi && (
          <div className="absolute top-2.5 inset-x-2.5 z-20 bg-[#14171F]/95 backdrop-blur-md text-white rounded-2xl px-3 py-2.5 shadow-lg border border-white/10 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#007AFF] flex items-center justify-center shrink-0">
              <CornerUpRight className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight">{selectedPoi.distanceM} m</span>
                <span className="text-[10px] text-slate-400">· {displayWalkMins} min {stepFree ? 'buggy/lift' : 'walk'}</span>
                {isDelayedReroute && selectedPoi.kind === 'gate' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 inline-flex items-center gap-0.5">
                    <AlertTriangle className="w-2.5 h-2.5" /> Rerouted
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-200 leading-tight truncate mt-0.5">
                {selectedPoi.turnHint}
              </div>
            </div>
          </div>
        )}

        {/* Top-Right Floor Layer Selector Pill + Zoom Controls (AllTrails inspired) */}
        <div className="absolute right-2.5 top-[78px] z-20 flex flex-col gap-1.5">
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-slate-200/80 p-1 flex flex-col gap-0.5">
            {(['L4', 'L3', 'L2'] as const).map((fl) => (
              <button
                key={fl}
                onClick={() => {
                  setLevel(fl);
                  setSelectedPoiId(null);
                }}
                className={`w-7 h-7 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                  level === fl ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
                title={`Switch to ${fl}`}
              >
                {fl}
              </button>
            ))}
          </div>
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-slate-200/80 p-1 flex flex-col gap-0.5">
            <button
              onClick={() => setZoom((z) => Math.min(1.28, +(z + 0.14).toFixed(2)))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Zoom In"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.92, +(z - 0.14).toFixed(2)))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Zoom Out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#007AFF] hover:bg-sky-50 cursor-pointer"
              title="Recenter"
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom-Left Compass + Scale Indicator */}
        <div className="absolute left-2.5 bottom-2.5 z-20 flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-full bg-white/95 shadow-md border border-slate-200/80 flex items-center justify-center">
            <Compass className="w-4 h-4 text-rose-500" />
          </div>
          <div className="bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg shadow-xs border border-slate-200/80 text-[9px] font-mono text-slate-600 flex items-center gap-1.5">
            <Layers className="w-3 h-3 text-[#75479C]" />
            <span>{level === 'L4' ? 'Departures & Pier' : level === 'L3' ? 'Retail Mezzanine' : 'Arrivals & Valet'}</span>
            <span className="text-slate-300">|</span>
            <span>0—100m</span>
          </div>
        </div>

        {/* Architectural 3D SVG Terminal Map */}
        <div className="w-full h-[315px] overflow-hidden flex items-center justify-center">
          <svg
            viewBox="0 0 360 325"
            className="w-full h-full transition-transform duration-300"
            style={{ transform: `scale(${zoom})` }}
          >
            <defs>
              <filter id="bldgShadow" x="-10%" y="-10%" width="125%" height="125%">
                <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0F172A" floodOpacity="0.13" />
              </filter>
              <filter id="pinShadow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0F172A" floodOpacity="0.22" />
              </filter>
              <linearGradient id="tarmacGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E4E9F2" />
                <stop offset="100%" stopColor="#D7DFEC" />
              </linearGradient>
              <linearGradient id="concourseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#F5F7FB" />
              </linearGradient>
              <linearGradient id="routeBlue" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#007AFF" />
                <stop offset="55%" stopColor="#5856D6" />
                <stop offset="100%" stopColor="#BD3861" />
              </linearGradient>
            </defs>

            {/* Airport Apron / Tarmac Ground */}
            <rect width="360" height="325" fill="url(#tarmacGrad)" />

            {/* Subtle Apron Taxiway Markings */}
            <path d="M 220 20 L 355 75" stroke="#F8FAFC" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.7" />
            <path d="M 295 220 L 355 190" stroke="#F8FAFC" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.7" />

            {/* Subtle Parked Aircraft Silhouettes Outside International Gates */}
            {level === 'L4' && !isAmd && (
              <g opacity="0.32" fill="#64748B">
                {/* Plane at Gate 64 */}
                <g transform="translate(278,42) rotate(-32)">
                  <path d="M0,-12 L2,-4 L13,2 L13,4 L2,1 L2,8 L6,11 L6,12 L0,10 L-6,12 L-6,11 L-2,8 L-2,1 L-13,4 L-13,2 L-2,-4 Z" />
                </g>
                {/* Plane at Gate 68 */}
                <g transform="translate(336,78) rotate(22)">
                  <path d="M0,-12 L2,-4 L13,2 L13,4 L2,1 L2,8 L6,11 L6,12 L0,10 L-6,12 L-6,11 L-2,8 L-2,1 L-13,4 L-13,2 L-2,-4 Z" />
                </g>
                {/* Plane at Gate 72 */}
                <g transform="translate(345,168) rotate(68)">
                  <path d="M0,-11 L2,-4 L12,2 L12,4 L2,1 L2,7 L5,10 L5,11 L0,9 L-5,11 L-5,10 L-2,7 L-2,1 L-12,4 L-12,2 L-2,-4 Z" />
                </g>
              </g>
            )}

            {/* 3D Extruded Architectural Building Base (Depth Wall) */}
            <path
              d="M 28 242 L 114 146 L 204 114 L 266 46 L 332 76 L 338 176 L 260 206 L 184 234 L 106 298 L 28 286 Z"
              fill="#CBD5E1"
              transform="translate(0, 7)"
            />

            {/* Main Terminal Concourse Roof / Floor Plan */}
            <path
              d="M 28 242 L 114 146 L 204 114 L 266 46 L 332 76 L 338 176 L 260 206 L 184 234 L 106 298 L 28 286 Z"
              fill="url(#concourseGrad)"
              stroke="#94A3B8"
              strokeWidth="1.5"
              strokeLinejoin="round"
              filter="url(#bldgShadow)"
            />

            {/* Interior Concourse Spine Walkway */}
            <path
              d="M 65 268 L 125 202 L 165 156 L 235 128 L 298 100"
              fill="none"
              stroke="#EEF2F7"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Travelator Chevrons */}
            <text x="182" y="143" fontSize="9" fontWeight="700" fill="#94A3B8" transform="rotate(-20, 182, 143)">
              › › ›
            </text>
            <text x="242" y="114" fontSize="9" fontWeight="700" fill="#94A3B8" transform="rotate(-24, 242, 114)">
              › › ›
            </text>

            {/* 3D Extruded Interior Pavilions (Lounge, Duty-Free, Security, Dining) */}
            <g>
              {/* Lounge Pavilion */}
              <rect x="108" y="128" width="58" height="38" rx="10" fill="#EDE9FE" stroke="#C4B5FD" strokeWidth="1.2" />
              {/* Duty-Free Beauty Hall */}
              <rect x="176" y="146" width="56" height="34" rx="10" fill="#FCE7F3" stroke="#F9A8D4" strokeWidth="1.2" />
              {/* Security / DigiYatra Hall */}
              <rect
                x="84"
                y="198"
                width="60"
                height="32"
                rx="9"
                fill={isSecuritySurge ? '#FFE4E6' : '#E0F2FE'}
                stroke={isSecuritySurge ? '#FB7185' : '#7DD3FC'}
                strokeWidth="1.4"
              />
              {/* Dining Pier */}
              <rect x="224" y="106" width="44" height="28" rx="8" fill="#FFEDD5" stroke="#FDBA74" strokeWidth="1" />
            </g>

            {/* Step-Free Elevator Core Badge */}
            {stepFree && (
              <g filter="url(#pinShadow)">
                <rect x="158" y="188" width="32" height="16" rx="5" fill="#75479C" />
                <text x="174" y="199" fontSize="7" fontWeight="800" fill="#FFFFFF" textAnchor="middle">
                  LIFT C
                </text>
              </g>
            )}

            {/* Apple Maps Style Cased Navigation Route Line */}
            {level === 'L4' && routePath && (
              <g>
                {/* White outer casing */}
                <path
                  d={routePath}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Primary brand navigation ribbon */}
                <path
                  d={routePath}
                  fill="none"
                  stroke={isDelayedReroute && targetPoi.kind === 'gate' ? '#F59E0B' : 'url(#routeBlue)'}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Animated directional pulse along path */}
                <path
                  d={routePath}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeDasharray="4 10"
                  strokeLinecap="round"
                  opacity="0.9"
                >
                  <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.1s" repeatCount="indefinite" />
                </path>

                {/* AllTrails / Apple Maps Style Directional Blue Puck ("You Are Here") */}
                <g transform={`translate(${userPos.x}, ${userPos.y})`}>
                  <circle r="15" fill="#007AFF" opacity="0.18">
                    <animate attributeName="r" values="10;18;10" dur="2s" repeatCount="indefinite" />
                  </circle>
                  <circle r="8" fill="#007AFF" stroke="#FFFFFF" strokeWidth="2.5" filter="url(#pinShadow)" />
                  <path d="M 0 -4 L 3.2 2.8 L 0 1.4 L -3.2 2.8 Z" fill="#FFFFFF" transform="rotate(35)" />
                </g>
              </g>
            )}

            {/* Interactive Map Pins */}
            {visiblePois.map((poi) => {
              const isSelected = selectedPoi?.id === poi.id;
              const isActiveGate = poi.id === `gate-${activeGateNum}`;
              const fill =
                poi.kind === 'gate'
                  ? isActiveGate
                    ? isDelayedReroute
                      ? '#D97706'
                      : '#007AFF'
                    : '#64748B'
                  : poi.kind === 'lounge'
                  ? '#75479C'
                  : poi.kind === 'dutyfree'
                  ? '#BD3861'
                  : poi.kind === 'security'
                  ? isSecuritySurge
                    ? '#E11D48'
                    : '#0284C7'
                  : poi.kind === 'fnb'
                  ? '#EA580C'
                  : '#4F46E5';

              return (
                <g
                  key={poi.id}
                  onClick={() => setSelectedPoiId(poi.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle cx={poi.x} cy={poi.y} r="14" fill={fill} opacity="0.18" />
                  )}
                  <circle
                    cx={poi.x}
                    cy={poi.y}
                    r={isSelected || isActiveGate ? 8.5 : 6.5}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    filter="url(#pinShadow)"
                  />
                  {/* Crisp Floating Pill Label */}
                  <g filter="url(#pinShadow)">
                    <rect
                      x={poi.x - 33}
                      y={poi.y + 10}
                      width="66"
                      height="15"
                      rx="7.5"
                      fill={isSelected ? '#111827' : '#FFFFFF'}
                      stroke={isSelected ? '#111827' : '#E2E8F0'}
                      strokeWidth="0.9"
                    />
                    <text
                      x={poi.x}
                      y={poi.y + 20}
                      fontSize="7.3"
                      fontWeight="800"
                      fill={isSelected ? '#FFFFFF' : '#1E293B'}
                      textAnchor="middle"
                    >
                      {poi.shortLabel}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Frosted Floating Bottom Action Sheet (AllTrails / Apple Maps Style) */}
      {selectedPoi && (
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl cymbal-gradient-soft text-[#75479C] flex items-center justify-center shrink-0">
                {selectedPoi.kind === 'lounge' ? (
                  <Armchair className="w-4.5 h-4.5" />
                ) : selectedPoi.kind === 'dutyfree' ? (
                  <ShoppingBag className="w-4.5 h-4.5" />
                ) : selectedPoi.kind === 'fnb' ? (
                  <Utensils className="w-4.5 h-4.5" />
                ) : selectedPoi.kind === 'valet' ? (
                  <Car className="w-4.5 h-4.5" />
                ) : selectedPoi.kind === 'pranaam' ? (
                  <ShieldCheck className="w-4.5 h-4.5" />
                ) : (
                  <Clock className="w-4.5 h-4.5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">{selectedPoi.label}</div>
                <div className="text-[11px] text-slate-500 truncate">{selectedPoi.meta}</div>
              </div>
            </div>
            <div className="shrink-0 bg-slate-100 rounded-xl px-2.5 py-1 text-right">
              <div className="text-xs font-black text-slate-900 flex items-center gap-1">
                <Footprints className="w-3 h-3 text-[#007AFF]" /> {displayWalkMins}m
              </div>
              <div className="text-[9px] font-semibold text-slate-500">{selectedPoi.distanceM}m</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedPoi.id === 'dutyfree' ? (
              <button
                onClick={onOpenDutyFree}
                className="flex-1 cymbal-gradient text-white text-[11px] font-bold py-2.5 rounded-xl shadow-xs cursor-pointer"
              >
                Open Share Your Cart
              </button>
            ) : selectedPoi.actionPrompt ? (
              <button
                onClick={() => onAskConcierge(selectedPoi.actionPrompt!)}
                className="flex-1 cymbal-gradient text-white text-[11px] font-bold py-2.5 rounded-xl shadow-xs cursor-pointer"
              >
                {selectedPoi.actionLabel}
              </button>
            ) : null}

            <button
              onClick={() =>
                onAskConcierge(
                  `Give me turn-by-turn ${stepFree ? 'step-free wheelchair/buggy' : 'walking'} indoor directions to ${selectedPoi.label}.`
                )
              }
              className="flex-1 bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold py-2.5 px-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#75479C]" /> Ask Gemini
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
