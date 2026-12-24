'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { checkInTicket, finalizeEvent, getAttendeeList, getScannerEvents } from '@/app/actions/check-in';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { nextEvent } from '@/core/utils/next-event';
import { OfflineStorage, verifyTicketOffline, type OfflineScanItem } from '@/core/utils/offline-ticket-verifier';
import { cn, getErrorMessage } from '@/core/utils/utils';
import { useAuth } from '@/hooks/use-auth';
import { usePolling } from '@/hooks/use-polling';
import { useToast } from '@/hooks/use-toast';

/** One high tone when a ticket is good, two low ones when it is not. */
function beep(good: boolean) {
  try {
    const audio = new AudioContext();
    for (const start of good ? [0] : [0, 0.2]) {
      const tone = audio.createOscillator();
      tone.frequency.value = good ? 880 : 220;
      tone.connect(audio.destination);
      tone.start(audio.currentTime + start);
      tone.stop(audio.currentTime + start + 0.14);
    }
    setTimeout(() => audio.close(), 600);
  } catch {
    // No sound on this device. The result is on the screen as well.
  }
}

type ScanResult = {
  success: boolean;
  message: string;
  timestamp: Date;
  ticket?: {
    ticketNumber: string;
    entryCode?: string | null;
    userName: string | null;
    userImage: string | null;
  };
};

export default function CheckInScannerClient() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [manualSearch, setManualSearch] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  
  const scannerRef = useRef<any>(null);

  // Offline Support State
  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineScanItem[]>([]);
  const syncingRef = useRef(false);
  const [localAttendeeList, setLocalAttendeeList] = useState<any[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const fetchEvents = useCallback(async () => {
    setLoadError(false);
    try {
      const data = await getScannerEvents();
      setEvents(data);
      if (data.length > 0 && !selectedEventId) {
        setSelectedEventId(nextEvent(data)!.id);
      }
    } catch (e) {
      // Otherwise a failed load just leaves an empty event picker.
      setLoadError(true);
      console.error(e);
    }
  }, [selectedEventId]);

  useEffect(() => {
    if (user) {
      // Anyone can be staff at an event. The server only returns events they may scan.
      fetchEvents().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user, fetchEvents]);

  // Pick up check-ins made on other scanners
  usePolling(fetchEvents, 15_000, !!selectedEventId && !isOffline);

  const selectedEvent = events.find(e => e.id === selectedEventId);
  const checkInCount = selectedEvent?.checkInCount || 0;
  const totalRegistrations = selectedEvent?.registeredCount || 0;
  const checkInRate = totalRegistrations > 0 ? Math.round((checkInCount / totalRegistrations) * 100) : 0;

  const syncOfflineQueue = useCallback(async () => {
    if (syncingRef.current || !user?.id || OfflineStorage.getQueue(user.id).length === 0) return;
    syncingRef.current = true;
    try {
      const { synced, refused, left } = await OfflineStorage.syncQueue(user.id, (item) =>
        checkInTicket(item.payload, item.eventId, { typed: item.typed, scannedAt: item.timestamp })
      );
      setOfflineQueue(left);
      if (synced > 0) {
        toast({ title: 'Offline check-ins saved', description: `${synced} check-ins were sent.` });
        fetchEvents();
      }
      if (refused.length > 0) {
        toast({
          title: `${refused.length} offline check-ins were refused`,
          description: refused.map(({ item, error }) => `${item.ticketNumber}: ${error}`).join('\n'),
          variant: 'destructive',
        });
      }
    } finally {
      syncingRef.current = false;
    }
  }, [user?.id, toast, fetchEvents]);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOnline = () => {
      setIsOffline(false);
      toast({ title: 'Back online', description: 'Sending the check-ins you made offline.' });
      syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOffline(true);
      toast({ title: 'No internet', description: 'Checking against the list on this device.', });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Scans from an earlier visit, for example after the page was closed while offline.
    setOfflineQueue(OfflineStorage.getQueue(user?.id));
    if (navigator.onLine) syncOfflineQueue();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineQueue, toast, user?.id]);

  useEffect(() => {
    if (selectedEventId) {
      setLocalAttendeeList(OfflineStorage.getCachedAttendees(selectedEventId));
    }
  }, [selectedEventId]);

  const downloadAttendeeList = async () => {
    if (!selectedEventId) return;
    setIsDownloading(true);
    try {
      const list = await getAttendeeList(selectedEventId);
      setLocalAttendeeList(list);
      OfflineStorage.saveCachedAttendees(selectedEventId, list);
      toast({ title: 'List downloaded', description: `${list.length} people. You can now check them in without internet.` });
    } catch (e) {
      toast({ title: 'Download failed', description: 'Try again in a moment.', variant: "destructive" });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFinalizeEvent = async () => {
    if (!selectedEventId) return;
    setProcessing(true);
    try {
      const res = await finalizeEvent(selectedEventId);
      toast({ title: 'Event closed', description: `${res.expiredCount} tickets that were not used are now expired.` });
      fetchEvents();
    } catch (e) {
      toast({ title: 'That did not work', description: 'Check-in was not closed', variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessCheckIn = useCallback(async (payload: string, typed = false) => {
    if (!selectedEventId) {
      toast({ title: 'That did not work', description: 'Choose an event first', variant: 'destructive' });
      return;
    }

    setProcessing(true);
    
    if (isOffline) {
      const offlineResult = verifyTicketOffline(payload, localAttendeeList);
      if (offlineResult.success && offlineResult.ticket) {
        const item = {
          payload,
          eventId: selectedEventId,
          timestamp: new Date().toISOString(),
          ticketNumber: offlineResult.ticket.ticketNumber,
          typed,
        };
        const updatedQueue = OfflineStorage.enqueue(item, user?.id);
        setOfflineQueue(updatedQueue);

        const updatedList = localAttendeeList.map(t =>
          t.ticketNumber.toLowerCase() === offlineResult.ticket!.ticketNumber.toLowerCase()
            ? { ...t, status: 'checked-in' }
            : t
        );
        setLocalAttendeeList(updatedList);
        OfflineStorage.saveCachedAttendees(selectedEventId, updatedList);

        setScanResult({
          success: true,
          message: offlineResult.message,
          timestamp: new Date(),
          ticket: offlineResult.ticket,
        });

        if (soundEnabled) beep(true);
      } else {
        setScanResult({
          success: false,
          message: offlineResult.message,
          timestamp: new Date(),
          ticket: offlineResult.ticket,
        });

        if (soundEnabled) beep(false);
      }

      setProcessing(false);
      setManualSearch('');
      return;
    }

    try {
      const response = await checkInTicket(payload, selectedEventId, { typed });
      
      if (response.success) {
        setScanResult({
          success: true,
          ticket: response.ticket,
          message: 'Checked in',
          timestamp: new Date()
        });
        
        fetchEvents();
        
        if (soundEnabled) beep(true);
      } else {
        setScanResult({ success: false, message: response.error, timestamp: new Date() });
        if (soundEnabled) beep(false);
      }
    } catch (error: any) {
      const errorMsg = getErrorMessage(error);
      const isNetworkErr = !navigator.onLine || errorMsg.toLowerCase().includes('failed to fetch') || errorMsg.toLowerCase().includes('network');

      // Auto-fallback to offline verification if network unexpectedly failed
      if (isNetworkErr && localAttendeeList.length > 0) {
        const offlineResult = verifyTicketOffline(payload, localAttendeeList);
        if (offlineResult.success && offlineResult.ticket) {
          const item = {
            payload,
            eventId: selectedEventId,
            timestamp: new Date().toISOString(),
            ticketNumber: offlineResult.ticket.ticketNumber,
          typed,
          };
          const updatedQueue = OfflineStorage.enqueue(item, user?.id);
          setOfflineQueue(updatedQueue);

          const updatedList = localAttendeeList.map(t =>
            t.ticketNumber.toLowerCase() === offlineResult.ticket!.ticketNumber.toLowerCase()
              ? { ...t, status: 'checked-in' }
              : t
          );
          setLocalAttendeeList(updatedList);
          OfflineStorage.saveCachedAttendees(selectedEventId, updatedList);

          setScanResult({
            success: true,
            message: 'Saved on this device. We will send it when you are back online.',
            timestamp: new Date(),
            ticket: offlineResult.ticket,
          });

          if (soundEnabled) beep(true);
          setProcessing(false);
          setManualSearch('');
          return;
        }
      }

      setScanResult({ 
        success: false, 
        message: errorMsg, 
        timestamp: new Date() 
      });
      
      if (soundEnabled) beep(false);
    } finally {
      setProcessing(false);
      setManualSearch('');
    }
  }, [
    fetchEvents,
    isOffline,
    localAttendeeList,
    selectedEventId,
    soundEnabled,
    toast,
    user?.id,
  ]);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch (e) {}
      scannerRef.current = null;
      setScanning(false);
    }
  }, []);

  const startScanner = useCallback(async () => {
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const html5QrCode = new Html5Qrcode("qr-reader");
      scannerRef.current = html5QrCode;
      
      await html5QrCode.start(
        { facingMode: "environment" }, 
        { fps: 10, qrbox: 250 }, 
        (decodedText) => {
            stopScanner();
            handleProcessCheckIn(decodedText);
        }, 
        () => {}
      );
      setScanning(true);
    } catch (err) {
      console.error(err);
      toast({ title: 'The camera did not start', description: 'Allow it in your browser, or type the code instead.', variant: 'destructive' });
    }
  }, [handleProcessCheckIn, stopScanner, toast]); 

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        stopScanner();
      }
    };
  }, [stopScanner]);

  if (authLoading || loading) return <Skeleton className="h-96 rounded-xl" />;

  if (!user || (events.length === 0 && !loadError)) {
    return (
      <>
        <PageHeader title="Check-in" />
        <EmptyState title="No events to check in for" description="You can scan tickets for events you organize, or where the organizer added you to the team." actionLabel="Explore events" actionHref="/explore" />
      </>
    );
  }

  const next = () => { setScanResult(null); startScanner(); };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Check-in" />
      {loadError && <LoadError what="your events" onRetry={fetchEvents} compact className="mb-6" />}

      <div className="space-y-5">
        <div className="flex items-end gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="scan-event">Event</Label>
            <Select value={selectedEventId} onValueChange={setSelectedEventId}>
              <SelectTrigger id="scan-event"><SelectValue placeholder="Choose an event" /></SelectTrigger>
              <SelectContent>{events.map((event) => <SelectItem key={event.id} value={event.id}>{event.title}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <p className="tabular pb-1 text-right text-caption text-notion-ink-muted"><span className="block font-poster text-[32px] leading-none text-notion-ink">{checkInCount}</span>of {totalRegistrations} in</p>
        </div>
        <Progress value={checkInRate} className="h-1" aria-label="Checked in" />

        {(isOffline || offlineQueue.length > 0) && (
          <p role="status" className="rounded-md bg-data-warning-soft px-4 py-3 text-body-sm text-notion-ink">
            {isOffline ? (localAttendeeList.length > 0 ? 'No internet. Tickets are checked against the list on this device.' : 'No internet, and the guest list is not on this device. Tickets cannot be checked.') : 'Back online.'}
            {offlineQueue.length > 0 && ` ${offlineQueue.length} check-ins are waiting to be sent.`}
          </p>
        )}

        <div className="relative overflow-hidden rounded-xl bg-[#16120E]">
          <div id="qr-reader" className="mx-auto min-h-72 w-full max-w-md" />
          {!scanning && !scanResult && (
            <div className="absolute inset-0 flex items-center justify-center"><Button size="lg" variant="secondary" onClick={startScanner} disabled={processing || !selectedEventId}>{processing ? 'Checking' : 'Scan a ticket'}</Button></div>
          )}
          {scanResult && (
            <div role="alert" className={cn('absolute inset-0 flex flex-col justify-between gap-4 p-6 text-white', scanResult.success ? 'bg-[#1F6B45]' : 'bg-[#A62A15]')}>
              <div>
                <p className="font-poster text-[40px] uppercase leading-none">{scanResult.success ? 'Come in' : 'Stop'}</p>
                <p className="mt-3 text-h3">{scanResult.success ? scanResult.ticket?.userName || 'Guest' : scanResult.message}</p>
                {scanResult.success && <p className="mt-1 text-body-sm">{scanResult.message}</p>}
                {scanResult.ticket?.ticketNumber && <p className="mt-1 font-mono text-caption">{scanResult.ticket.ticketNumber}</p>}
              </div>
              <div className="flex gap-2">
                <Button size="lg" variant="secondary" onClick={next}>Scan the next one</Button>
                <Button size="lg" variant="ghost" className="text-white hover:bg-white/15 hover:text-white" onClick={() => setScanResult(null)}>Close</Button>
              </div>
            </div>
          )}
        </div>
        {scanning && <Button variant="outline" onClick={stopScanner}>Stop the camera</Button>}

        <form onSubmit={(e) => { e.preventDefault(); stopScanner(); handleProcessCheckIn(manualSearch.trim(), true); }} className="space-y-1.5">
          <Label htmlFor="ticket-code">Or type the code on the ticket</Label>
          <div className="flex gap-2">
            <Input id="ticket-code" autoComplete="off" maxLength={20} placeholder="123456" value={manualSearch} onChange={(e) => setManualSearch(e.target.value)} className="font-mono" />
            <Button type="submit" disabled={!manualSearch.trim() || processing || !selectedEventId}>Check in</Button>
          </div>
        </form>

        <div className="divide-y divide-border rounded-xl border border-border bg-card text-body-sm">
          <div className="flex items-center gap-4 p-4">
            <div className="flex-1"><p className="font-medium text-notion-ink">Work without internet</p><p className="text-caption text-notion-ink-muted">{localAttendeeList.length > 0 ? `${localAttendeeList.length} people are on this device.` : 'Save the guest list on this device before the doors open.'}</p></div>
            <Button size="sm" variant="outline" onClick={downloadAttendeeList} disabled={isDownloading || !selectedEventId}>{isDownloading ? 'Saving' : 'Save the list'}</Button>
          </div>
          <label className="flex items-center gap-4 p-4"><span className="flex-1 font-medium text-notion-ink">Sound</span><Switch checked={soundEnabled} onCheckedChange={setSoundEnabled} /></label>
          <div className="flex items-center gap-4 p-4">
            <div className="flex-1"><p className="font-medium text-notion-ink">Close check-in</p><p className="text-caption text-notion-ink-muted">When the event is over</p></div>
            <ConfirmButton size="sm" variant="outline" disabled={processing || !selectedEventId} title="Close check-in?" description="Tickets that were not used expire and cannot be scanned any more. This cannot be undone." action="Close check-in" onConfirm={handleFinalizeEvent}>Close</ConfirmButton>
          </div>
        </div>
      </div>
    </div>
  );
}
