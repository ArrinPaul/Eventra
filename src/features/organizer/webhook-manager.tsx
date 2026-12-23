'use client';
// 
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Globe, Trash2, Loader2, Link as LinkIcon, ShieldCheck } from 'lucide-react';
import { cn } from '@/core/utils/utils';
import { createWebhook, deleteWebhook, listWebhooks } from '@/app/actions/organizer-tools';
import { useEffect } from 'react';

export function WebhookManager({ eventId }: { eventId?: string }) {
  const { toast } = useToast();
  const [webhooks, setWebhooks] = useState<any[]>([]);

  const [url, setUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['registration.created']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const rows = await listWebhooks(eventId);
      if (!mounted) return;
      setWebhooks(rows.map((w) => ({ id: w.id, url: w.url, events: w.events, secret: w.secret })));
    }

    load();
    return () => {
      mounted = false;
    };
  }, [eventId]);

  const eventOptions = [
    { id: 'registration.created', label: 'Registration Created' },
    { id: 'checkin.completed', label: 'Check-in Completed' },
    { id: 'event.cancelled', label: 'Event Cancelled' },
  ];

  const handleToggleEvent = (eventId: string) => {
    setSelectedEvents(prev => 
      prev.includes(eventId) ? prev.filter(e => e !== eventId) : [...prev, eventId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url || selectedEvents.length === 0) return;

    setIsSubmitting(true);
    try {
      const result = await createWebhook({ url, events: selectedEvents, eventId });
      if (!result.success) throw new Error(result.error);
      setUrl('');
      const rows = await listWebhooks(eventId);
      setWebhooks(rows.map((w) => ({ id: w.id, url: w.url, events: w.events, secret: w.secret })));
      toast({ title: 'Webhook created!' });
    } catch (error) {
      toast({ title: 'Failed to create webhook', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="bg-card border-border text-foreground">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Webhooks
        </CardTitle>
        <CardDescription className="text-muted-foreground text-xs">
          Notify external systems (n8n, Zapier, etc.) when events happen.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="url" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target URL</Label>
            <Input 
              id="url"
              placeholder="https://your-endpoint.com/webhook"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="bg-card border-border"
              required
            />
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Trigger Events</Label>
            <div className="grid grid-cols-1 gap-2">
              {eventOptions.map((opt) => (
                <div key={opt.id} className="flex items-center space-x-2">
                  <Checkbox 
                    id={opt.id} 
                    checked={selectedEvents.includes(opt.id)}
                    onCheckedChange={() => handleToggleEvent(opt.id)}
                  />
                  <label htmlFor={opt.id} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    {opt.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full bg-primary hover:bg-primary/90" 
            disabled={isSubmitting || !url || selectedEvents.length === 0}
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Webhook"}
          </Button>
        </form>

        {webhooks.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-border">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your Webhooks</Label>
            <div className="space-y-2">
              {webhooks.map((w) => (
                <div key={w.id} className="p-3 rounded-lg border border-border bg-card text-xs">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="truncate font-mono text-primary">{w.url}</p>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 text-destructive hover:bg-red-400/10"
                      onClick={async () => {
                        await deleteWebhook(w.id);
                        setWebhooks((prev) => prev.filter((x) => x.id !== w.id));
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {w.events.map((e: string) => (
                      <Badge key={e} variant="outline" className="text-[9px] py-0 border-border">{e}</Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-3 text-[10px] text-muted-foreground pt-2 border-t border-border/50">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Secret: {w.secret.substring(0, 10)}...</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


