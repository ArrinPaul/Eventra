'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Printer, 
  Download, 
  Search, 
  Filter, 
  Sparkles, 
  Check, 
  Users, 
  Layers, 
  QrCode, 
  Loader2, 
  Grid3X3, 
  Square,
  FileText,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PrintableBadgeCard } from './printable-badge-card';
import { BadgeAttendeeData, calculateSheetGrid } from '@/core/utils/badge-generator';
import { getEventBadgeData } from '@/app/actions/printable-badges';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';

interface BadgePrintManagerProps {
  initialEvents?: { id: string; title: string }[];
  defaultEventId?: string;
}

export default function BadgePrintManager({
  initialEvents = [],
  defaultEventId,
}: BadgePrintManagerProps) {
  const { toast } = useToast();
  const [selectedEventId, setSelectedEventId] = useState<string>(defaultEventId || initialEvents[0]?.id || '');
  const [badges, setBadges] = useState<BadgeAttendeeData[]>([]);
  const [eventMeta, setEventMeta] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [layoutMode, setLayoutMode] = useState<'grid-sheet' | 'individual'>('grid-sheet');

  const printContainerRef = useRef<HTMLDivElement>(null);

  const loadBadges = async (eventId: string) => {
    if (!eventId) return;
    setLoading(true);
    try {
      const res = await getEventBadgeData(eventId);
      if (res.success) {
        setBadges(res.badges);
        setEventMeta(res.event);
      } else {
        toast({ title: 'Failed to load badges', description: res.error, variant: 'destructive' });
      }
    } catch (e: any) {
      toast({ title: 'That did not work', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadBadges(selectedEventId);
    }
  }, [selectedEventId]);

  // Filtered badges
  const filteredBadges = badges.filter((b) => {
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.ticketNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.companyOrCollege && b.companyOrCollege.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === 'all' || b.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const { totalPages, pages } = calculateSheetGrid(filteredBadges.length, 6);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans">
      
      {/* HEADER (HIDDEN ON PRINT) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-h1 font-semibold text-foreground">Name badges</h1>
            <Badge className="bg-primary/10 text-primary border-primary/20 gap-1 font-mono text-xs">
              <Sparkles className="w-3 h-3" /> Fits Avery 3x4&quot; labels
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Print a badge for everyone registered. The code on it works at check-in.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            size="lg"
            onClick={handlePrint}
            disabled={filteredBadges.length === 0}
            className="rounded-xl font-semibold gap-2 shadow-sm"
          >
            <Printer className="w-4 h-4" /> Print badges ({filteredBadges.length})
          </Button>
        </div>
      </div>

      {/* CONTROLS & FILTERS (HIDDEN ON PRINT) */}
      <Card className="rounded-xl border-border shadow-sm print:hidden">
        <CardContent className="p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* EVENT SELECTOR (IF MULTIPLE) */}
          {initialEvents.length > 1 && (
            <div className="w-full md:w-64">
              <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select event" />
                </SelectTrigger>
                <SelectContent>
                  {initialEvents.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* SEARCH */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name or ticket"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 rounded-xl"
            />
          </div>

          {/* ROLE FILTER */}
          <div className="w-full md:w-48">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles ({badges.length})</SelectItem>
                <SelectItem value="vip">VIP</SelectItem>
                <SelectItem value="speaker">Speakers</SelectItem>
                <SelectItem value="attendee">Attendees</SelectItem>
                <SelectItem value="organizer">Organizers</SelectItem>
                <SelectItem value="sponsor">Sponsors</SelectItem>
                <SelectItem value="volunteer">Staff / volunteers</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* LAYOUT MODE TOGGLE */}
          <div className="flex items-center gap-1 bg-muted p-1 rounded-xl shrink-0">
            <button
              onClick={() => setLayoutMode('grid-sheet')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors",
                layoutMode === 'grid-sheet' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              )}
            >
              <Grid3X3 className="w-3.5 h-3.5" /> Six per page
            </button>
            <button
              onClick={() => setLayoutMode('individual')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors",
                layoutMode === 'individual' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              )}
            >
              <Square className="w-3.5 h-3.5" /> One by one
            </button>
          </div>

        </CardContent>
      </Card>

      {/* STATS STRIP (HIDDEN ON PRINT) */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-2 print:hidden">
        <span>Showing <strong className="text-foreground">{filteredBadges.length}</strong> of {badges.length} attendee badges</span>
        {layoutMode === 'grid-sheet' && (
          <span>About <strong className="text-foreground">{totalPages}</strong> A4 sheets</span>
        )}
      </div>

      {/* BADGES DISPLAY & PRINT CONTAINER */}
      <div ref={printContainerRef} className="print:m-0 print:p-0">
        
        {loading ? (
          <div className="p-6 text-center text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-primary" /> Loading
          </div>
        ) : filteredBadges.length === 0 ? (
          <Card className="p-6 text-center rounded-xl border-dashed border-border bg-muted/20">
            <Users className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-base font-semibold text-foreground">No badges match</p>
            <p className="text-xs text-muted-foreground mt-1">
              Choose another event or change the search.
            </p>
          </Card>
        ) : layoutMode === 'grid-sheet' ? (
          // 6-PER-PAGE SHEET LAYOUT
          <div className="space-y-8 print:space-y-0">
            {pages.map((pageIndices, pageIndex) => (
              <div
                key={pageIndex}
                className="bg-card p-6 rounded-xl border border-border shadow-sm print:shadow-none print:border-none print:p-0 print:m-0 print:break-after-page"
                style={{ pageBreakAfter: 'always' }}
              >
                <div className="text-xs text-muted-foreground mb-4 font-mono print:hidden flex justify-between">
                  <span>Page {pageIndex + 1} of {totalPages} (Sheet of 6 Badges)</span>
                  <span>Avery 3x4&quot;</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 print:grid-cols-2 print:gap-4 justify-items-center">
                  {pageIndices.map((idx) => (
                    <PrintableBadgeCard key={filteredBadges[idx].id} badge={filteredBadges[idx]} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // INDIVIDUAL BADGES GRID
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 justify-items-center">
            {filteredBadges.map((badge) => (
              <PrintableBadgeCard key={badge.id} badge={badge} />
            ))}
          </div>
        )}

      </div>

    </div>
  );
}
