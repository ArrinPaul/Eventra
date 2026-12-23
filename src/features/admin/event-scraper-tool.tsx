'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Globe, Sparkles, Plus, ExternalLink, CheckCircle2 } from 'lucide-react';
import { scrapeEventMetadata, ingestExternalEvent } from '@/app/actions/scraper';
import { getIngestionSources, seedIngestionSources } from '@/app/actions/ingestion';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';

export function EventScraperTool() {
  const { toast } = useToast();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [ingesting, setIngesting] = useState(false);
  const [sources, setSources] = useState<any[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);
  
  const [category, setCategory] = useState('Technology');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);

  React.useEffect(() => {
    fetchSources();
  }, []);

  const fetchSources = async () => {
    setLoadingSources(true);
    const data = await getIngestionSources();
    setSources(data);
    setLoadingSources(false);
  };

  const handleSeedSources = async () => {
    const result = await seedIngestionSources();
    if (result.success) {
      toast({ title: 'Sources updated' });
      fetchSources();
    }
  };

  const handleScrape = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setPreview(null);
    try {
      const data = await scrapeEventMetadata(url);
      setPreview(data);
      toast({ title: 'Event found' });
    } catch (e: any) {
      toast({ title: 'Could not read that page', description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleIngest = async () => {
    if (!preview) return;
    setIngesting(true);
    try {
      const result = await ingestExternalEvent({
        ...preview,
        category,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(new Date(startDate).getTime() + 4 * 60 * 60 * 1000).toISOString(),
      });

      if (result.success) {
        toast({ title: 'Event imported', description: 'It is now listed on Explore.' });
        setPreview(null);
        setUrl('');
      } else {
        throw new Error(result.error);
      }
    } catch (e: any) {
      toast({ title: 'Import failed', description: e.message, variant: "destructive" });
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-card border-border text-foreground">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            Import an event
          </CardTitle>
          <CardDescription>
            Paste a link from Eventbrite, Meetup or another site. We read the title, picture and description.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="flex-1 space-y-2">
              <Label htmlFor="event-url">Link</Label>
              <Input 
                id="event-url"
                placeholder="https://www.eventbrite.com/e/..." 
                value={url}
                onChange={e => setUrl(e.target.value)}
                className="bg-muted/30 border-border"
              />
            </div>
            <Button 
              className="mt-8 bg-primary hover:bg-primary/90" 
              onClick={handleScrape}
              disabled={loading || !url}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
              Read page
            </Button>
          </div>

          {preview && (
            <div className="mt-8 p-6 bg-muted/20 border border-border rounded-2xl space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1">
                  <div className="aspect-square relative rounded-xl overflow-hidden bg-black/40 border border-border">
                    {preview.imageUrl ? (
                      <Image src={preview.imageUrl} fill className="object-cover" alt="Preview" />
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground"><Globe size={32} /></div>
                    )}
                  </div>
                </div>
                <div className="md:col-span-3 space-y-4">
                  <div>
                    <h3 className="text-xl font-semibold text-foreground">{preview.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{preview.description}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <select 
                        className="w-full bg-card border border-border rounded-md p-2 text-sm focus:ring-1 focus:ring-primary outline-none"
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                      >
                        <option>Technology</option>
                        <option>Business</option>
                        <option>Social</option>
                        <option>Design</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label>Date</Label>
                      <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-card border-border" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border/50">
                <Button variant="ghost" onClick={() => setPreview(null)}>Discard</Button>
                <Button className="bg-data-positive hover:bg-data-positive" onClick={handleIngest} disabled={ingesting}>
                  {ingesting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                  Import
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {!preview && (
        <Card className="bg-card border-border text-foreground overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">Places to look</CardTitle>
              <CardDescription>Sites that list events you can import.</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="border-border" onClick={handleSeedSources}>
              <Sparkles className="w-3.5 h-3.5 mr-2 text-primary" />
              Add the usual sites
            </Button>
          </CardHeader>
          <CardContent className="p-0">
             <div className="divide-y divide-border/50">
                {loadingSources ? (
                  <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" /></div>
                ) : sources.length > 0 ? (
                  sources.map((source) => (
                    <div key={source.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                             <Globe className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                             <p className="font-semibold text-sm">{source.name}</p>
                             <p className="text-xs text-muted-foreground font-semibold">{source.category}</p>
                          </div>
                       </div>
                       <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" className="h-8 text-xs border border-border" onClick={() => setUrl(source.url)}>
                            Use source
                          </Button>
                          <a href={source.url} target="_blank" rel="noreferrer" className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-primary">
                             <ExternalLink className="w-4 h-4" />
                          </a>
                       </div>
                    </div>
                  ))
                ) : (
                  <div className="py-10 text-center text-muted-foreground">
                    <p className="text-xs">No sites yet.</p>
                  </div>
                )}
             </div>
          </CardContent>
        </Card>
      )}

      {!preview && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
           {[
             { title: 'Semantic slugs', desc: 'Auto-generated SEO paths.', icon: <CheckCircle2 className="w-4 h-4 text-data-positive" /> },
             { title: 'Vector sync', desc: 'Immediate similarity indexing.', icon: <CheckCircle2 className="w-4 h-4 text-data-positive" /> },
             { title: 'Proxy masking', desc: 'Safe external link routing.', icon: <CheckCircle2 className="w-4 h-4 text-data-positive" /> },
           ].map((feat, i) => (
             <div key={i} className="p-4 bg-card border border-border rounded-xl flex items-start gap-3">
                <div className="mt-0.5">{feat.icon}</div>
                <div>
                   <p className="text-sm font-semibold">{feat.title}</p>
                   <p className="text-xs text-muted-foreground">{feat.desc}</p>
                </div>
             </div>
           ))}
        </div>
      )}
    </div>
  );
}
