'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/core/utils/utils';
import { NODE_CATEGORY_CONFIG } from './node-icon-map';
import { findDynamicPath } from './pathfinding';
import type { DynamicMapNode } from './types';

interface Place { id: string; name: string; description: string | null; category: string; x: number; y: number }
interface EventMapViewerProps {
  map: { imageUrl: string; imageWidth: number; imageHeight: number; edges: { from: string; to: string }[]; nodes: Place[] };
}

function PlaceSelect({ id, label, places, value, onChange }: { id: string; label: string; places: Place[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value ?? ''} onValueChange={onChange}>
        <SelectTrigger id={id}><SelectValue placeholder="Choose a place" /></SelectTrigger>
        <SelectContent>{places.map((place) => <SelectItem key={place.id} value={place.id}>{place.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}

export function EventMapViewer({ map }: EventMapViewerProps) {
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const places = useMemo(() => [...map.nodes].sort((a, b) => a.name.localeCompare(b.name)), [map.nodes]);
  const path = useMemo(() => (from && to && from !== to ? findDynamicPath(from, to, map.nodes as DynamicMapNode[], map.edges) : []), [from, to, map]);

  // Marks keep the same size on screen for small and large pictures.
  const unit = map.imageWidth / 100;
  const at = (id: string) => {
    const place = map.nodes.find((n) => n.id === id)!;
    return { x: (place.x / 100) * map.imageWidth, y: (place.y / 100) * map.imageHeight };
  };
  const pick = (id: string) => (!from || (from && to) ? (setFrom(id), setTo(null)) : id !== from && setTo(id));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="overflow-auto rounded-xl border border-border bg-white">
        <svg viewBox={`0 0 ${map.imageWidth} ${map.imageHeight}`} className="block w-full min-w-[560px]" role="group" aria-label="Venue map">
          <image href={map.imageUrl} width={map.imageWidth} height={map.imageHeight} />
          {path.length > 1 && (
            <polyline points={path.map((step) => { const p = at(step.nodeId); return `${p.x},${p.y}`; }).join(' ')} fill="none" stroke="#C8351C" strokeWidth={unit * 0.7} strokeLinecap="round" strokeLinejoin="round" />
          )}
          {map.nodes.map((place) => {
            const { x, y } = at(place.id);
            const active = place.id === from || place.id === to;
            return (
              <g key={place.id} onClick={() => pick(place.id)} className="cursor-pointer">
                <circle cx={x} cy={y} r={unit * (active ? 1.5 : 1.1)} fill={active ? '#C8351C' : '#16120E'} stroke="#fff" strokeWidth={unit * 0.35} />
                <text x={x} y={y + unit * 3.2} textAnchor="middle" fontSize={unit * 1.7} fontWeight="600" fill="#16120E" stroke="#fff" strokeWidth={unit * 0.4} paintOrder="stroke">{place.name}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <aside className="space-y-5">
        <PlaceSelect id="from" label="You are at" places={places} value={from} onChange={setFrom} />
        <PlaceSelect id="to" label="You want to go to" places={places} value={to} onChange={setTo} />
        <div aria-live="polite">
          {from && to && from !== to && path.length < 2 && <p className="text-body-sm text-notion-ink-secondary">There is no marked way between these two places. Ask someone from the event.</p>}
          {path.length > 1 && (
            <>
              <ol className="space-y-2">
                {path.map((step, i) => (
                  <li key={step.nodeId} className="flex gap-3 text-body-sm">
                    <span className="tabular w-4 shrink-0 font-mono text-notion-ink-muted">{i + 1}</span>
                    <span className={cn((i === 0 || i === path.length - 1) && 'font-medium')}>{step.name}</span>
                  </li>
                ))}
              </ol>
              <Button size="sm" variant="ghost" className="-ml-3 mt-3" onClick={() => { setFrom(null); setTo(null); }}>Clear</Button>
            </>
          )}
        </div>
        {to && path.length < 2 ? null : !from && (
          <ul className="space-y-2 border-t border-border pt-5">
            {places.filter((p) => p.description).map((p) => (
              <li key={p.id} className="text-caption"><span className="font-medium text-notion-ink">{p.name}</span> <span className="text-notion-ink-muted">{p.description || NODE_CATEGORY_CONFIG[p.category]?.label}</span></li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
