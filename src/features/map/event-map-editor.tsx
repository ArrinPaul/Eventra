'use client';

import React, { useState, useRef, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useStorage } from '@/lib/storage';
import { saveEventMap, type MapEdge, type MapNodeInput } from '@/app/actions/event-maps';
import { NODE_CATEGORY_CONFIG } from './node-icon-map';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { X } from 'lucide-react';
import { reasonOf } from '@/lib/reason';

type EditorMode = 'place' | 'connect' | 'select';
const HELP: Record<EditorMode, string> = {
  place: 'Click on the picture to add a place.',
  connect: 'Click two places you can walk between.',
  select: 'Click a place to change its name.',
};

interface EventMapEditorProps {
  eventId: string;
  existingMap?: {
    imageUrl: string;
    imageWidth: number;
    imageHeight: number;
    edges: MapEdge[];
    nodes: Array<{
      id: string;
      name: string;
      description: string | null;
      category: string;
      x: number;
      y: number;
      icon: string;
      color: string;
    }>;
  } | null;
}

export function EventMapEditor({ eventId, existingMap }: EventMapEditorProps) {
  const { uploadFile } = useStorage();
  const { toast } = useToast();
  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageUrl, setImageUrl] = useState(existingMap?.imageUrl || '');
  const [imageWidth, setImageWidth] = useState(existingMap?.imageWidth || 0);
  const [imageHeight, setImageHeight] = useState(existingMap?.imageHeight || 0);
  const [nodes, setNodes] = useState<MapNodeInput[]>(
    existingMap?.nodes.map(n => ({
      id: n.id,
      name: n.name,
      description: n.description || undefined,
      category: n.category,
      x: typeof n.x === 'string' ? parseFloat(n.x) : n.x,
      y: typeof n.y === 'string' ? parseFloat(n.y) : n.y,
      icon: n.icon,
      color: n.color,
    })) || []
  );
  const [edges, setEdges] = useState<MapEdge[]>(existingMap?.edges || []);

  const [mode, setMode] = useState<EditorMode>('place');
  const [selectedCategory, setSelectedCategory] = useState('location');
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showNodeDialog, setShowNodeDialog] = useState(false);
  const [pendingNodePos, setPendingNodePos] = useState<{ x: number; y: number } | null>(null);
  const [editingNode, setEditingNode] = useState<MapNodeInput | null>(null);
  const [nodeName, setNodeName] = useState('');
  const [nodeDescription, setNodeDescription] = useState('');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFile(file);
      const img = new Image();
      img.onload = () => {
        setImageWidth(img.naturalWidth);
        setImageHeight(img.naturalHeight);
        setImageUrl(url);
        setNodes([]);
        setEdges([]);
      };
      img.src = url;
    } catch (err) {
      toast({ title: 'The picture was not uploaded', description: reasonOf(err), variant: 'destructive' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSvgClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (mode !== 'place') return;
    const svg = svgRef.current;
    if (!svg || !imageWidth || !imageHeight) return;

    const rect = svg.getBoundingClientRect();
    const scaleX = imageWidth / rect.width;
    const scaleY = imageHeight / rect.height;
    const svgX = (e.clientX - rect.left) * scaleX;
    const svgY = (e.clientY - rect.top) * scaleY;
    const percentX = (svgX / imageWidth) * 100;
    const percentY = (svgY / imageHeight) * 100;

    setPendingNodePos({ x: percentX, y: percentY });
    setEditingNode(null);
    setNodeName('');
    setNodeDescription('');
    setShowNodeDialog(true);
  }, [mode, imageWidth, imageHeight]);

  const handleNodeClick = useCallback((nodeId: string) => {
    if (mode === 'connect') {
      if (connectFrom === null) {
        setConnectFrom(nodeId);
      } else if (connectFrom !== nodeId) {
        const exists = edges.some(
          e => (e.from === connectFrom && e.to === nodeId) ||
               (e.from === nodeId && e.to === connectFrom)
        );
        if (!exists) {
          setEdges(prev => [...prev, { from: connectFrom, to: nodeId }]);
        }
        setConnectFrom(null);
      }
    } else if (mode === 'select') {
      setSelectedNodeId(nodeId);
      const node = nodes.find(n => n.id === nodeId);
      if (node) {
        setEditingNode(node);
        setNodeName(node.name);
        setNodeDescription(node.description || '');
        setPendingNodePos(null);
        setShowNodeDialog(true);
      }
    } else {
      setSelectedNodeId(nodeId);
    }
  }, [mode, connectFrom, edges, nodes]);

  const handleSaveNode = () => {
    if (!nodeName.trim()) return;

    if (editingNode) {
      setNodes(prev => prev.map(n =>
        n.id === editingNode.id
          ? { ...n, name: nodeName, description: nodeDescription || undefined }
          : n
      ));
    } else if (pendingNodePos) {
      const newNode: MapNodeInput = {
        id: crypto.randomUUID(),
        name: nodeName,
        description: nodeDescription || undefined,
        category: selectedCategory,
        x: pendingNodePos.x,
        y: pendingNodePos.y,
        icon: NODE_CATEGORY_CONFIG[selectedCategory]?.symbol || 'L',
        color: NODE_CATEGORY_CONFIG[selectedCategory]?.color || '#6366f1',
      };
      setNodes(prev => [...prev, newNode]);
    }

    setShowNodeDialog(false);
    setPendingNodePos(null);
    setEditingNode(null);
    setNodeName('');
    setNodeDescription('');
  };

  const handleDeleteNode = (nodeId: string) => {
    setNodes(prev => prev.filter(n => n.id !== nodeId));
    setEdges(prev => prev.filter(e => e.from !== nodeId && e.to !== nodeId));
    setSelectedNodeId(null);
  };

  const handleSave = async () => {
    if (!imageUrl || !imageWidth || !imageHeight) return;
    setSaving(true);
    const result = await saveEventMap(eventId, { imageUrl, imageWidth, imageHeight, nodes, edges }).catch(() => null);
    setSaving(false);
    toast(result?.success ? { title: 'Map saved' } : { title: 'The map was not saved', description: 'Try again in a moment.', variant: 'destructive' });
  };

  const file = <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />;
  if (!imageUrl) {
    return (
      <button type="button" onClick={() => fileInputRef.current?.click()} className="flex h-72 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-card hover:border-notion-ink">
        {file}
        <span className="text-body-sm font-medium text-notion-ink">Choose a picture of the floor plan</span>
        <span className="text-caption text-notion-ink-muted">Then you mark the rooms and the ways between them</span>
      </button>
    );
  }

  // Marks keep the same size on screen for small and large pictures.
  const unit = imageWidth / 100;
  const at = (node: { x: number; y: number }) => ({ x: (node.x / 100) * imageWidth, y: (node.y / 100) * imageHeight });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      {file}
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Tabs value={mode} onValueChange={(value) => { setMode(value as EditorMode); setConnectFrom(null); }}>
            <TabsList><TabsTrigger value="place">Add places</TabsTrigger><TabsTrigger value="connect">Draw ways</TabsTrigger><TabsTrigger value="select">Change names</TabsTrigger></TabsList>
          </Tabs>
          <p className="text-caption text-notion-ink-muted">{connectFrom ? 'Now click the second place.' : HELP[mode]}</p>
        </div>
        <div className="overflow-auto rounded-xl border border-border bg-white">
          <svg ref={svgRef} role="group" aria-label="Venue map" viewBox={`0 0 ${imageWidth} ${imageHeight}`} className={`block w-full min-w-[560px] ${mode === 'place' ? 'cursor-crosshair' : ''}`} onClick={handleSvgClick}>
            <image href={imageUrl} width={imageWidth} height={imageHeight} />
            {edges.map((edge, i) => {
              const from = nodes.find((n) => n.id === edge.from);
              const to = nodes.find((n) => n.id === edge.to);
              if (!from || !to) return null;
              return <line key={i} x1={at(from).x} y1={at(from).y} x2={at(to).x} y2={at(to).y} stroke="#C8351C" strokeWidth={unit * 0.4} strokeDasharray={`${unit} ${unit * 0.6}`} />;
            })}
            {nodes.map((node) => {
              const { x, y } = at(node);
              const active = connectFrom === node.id || selectedNodeId === node.id;
              return (
                <g key={node.id} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); if (node.id) handleNodeClick(node.id); }}>
                  <circle cx={x} cy={y} r={unit * (active ? 1.5 : 1.1)} fill={active ? '#C8351C' : '#16120E'} stroke="#fff" strokeWidth={unit * 0.35} />
                  <text x={x} y={y + unit * 3.2} textAnchor="middle" fontSize={unit * 1.7} fontWeight="600" fill="#16120E" stroke="#fff" strokeWidth={unit * 0.4} paintOrder="stroke">{node.name}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <aside className="space-y-6">
        <div className="flex gap-2">
          <Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? 'Saving' : 'Save map'}</Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} title="This starts the map again">New picture</Button>
        </div>
        <section>
          <h2 className="text-title text-notion-ink">Places</h2>
          {nodes.length === 0 ? <p className="mt-1 text-caption text-notion-ink-muted">None yet.</p> : (
            <ul className="mt-2 divide-y divide-border">
              {nodes.map((node) => (
                <li key={node.id} className="flex items-center gap-2 py-1.5 text-body-sm">
                  <span className="min-w-0 flex-1 truncate">{node.name}</span>
                  <span className="text-caption text-notion-ink-muted">{NODE_CATEGORY_CONFIG[node.category ?? 'location']?.label}</span>
                  <button type="button" aria-label={`Remove ${node.name}`} className="rounded-sm p-1 text-notion-ink-muted hover:bg-muted hover:text-notion-ink" onClick={() => node.id && handleDeleteNode(node.id)}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {edges.length > 0 && (
          <section>
            <h2 className="text-title text-notion-ink">Ways</h2>
            <ul className="mt-2 divide-y divide-border">
              {edges.map((edge, i) => {
                const label = `${nodes.find((n) => n.id === edge.from)?.name} to ${nodes.find((n) => n.id === edge.to)?.name}`;
                return (
                  <li key={i} className="flex items-center gap-2 py-1.5 text-body-sm">
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <button type="button" aria-label={`Remove ${label}`} className="rounded-sm p-1 text-notion-ink-muted hover:bg-muted hover:text-notion-ink" onClick={() => setEdges((all) => all.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </aside>

      <Dialog open={showNodeDialog} onOpenChange={setShowNodeDialog}>
        <DialogContent className="max-w-md">
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); handleSaveNode(); }}>
            <DialogHeader><DialogTitle>{editingNode ? 'Change this place' : 'Add a place'}</DialogTitle></DialogHeader>
            <div className="space-y-1.5"><Label htmlFor="place-name">Name</Label><Input id="place-name" required maxLength={60} value={nodeName} onChange={(e) => setNodeName(e.target.value)} /></div>
            {!editingNode && (
              <div className="space-y-1.5">
                <Label htmlFor="place-kind">Kind</Label>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger id="place-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(NODE_CATEGORY_CONFIG).map(([value, { label }]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5"><Label htmlFor="place-info">What is here? (optional)</Label><Textarea id="place-info" maxLength={300} rows={2} value={nodeDescription} onChange={(e) => setNodeDescription(e.target.value)} /></div>
            <DialogFooter><Button type="submit" disabled={!nodeName.trim()}>{editingNode ? 'Save' : 'Add'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
