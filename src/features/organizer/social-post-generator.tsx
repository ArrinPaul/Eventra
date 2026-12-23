'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Loader2, Sparkles, Copy, Check, MessageSquare, Briefcase, Camera, Share2, Send } from 'lucide-react';
import { generateSocialMediaPosts } from '@/app/actions/event-insights';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function SocialPostGenerator({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState<any[] | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const result = await generateSocialMediaPosts(eventId);
      setPosts(result.map((content: string, i: number) => {
        const platforms = ['X (Twitter)', 'LinkedIn', 'Instagram'];
        const icons = [MessageSquare, Briefcase, Camera];
        return { 
          platform: platforms[i] || 'Social', 
          content,
          icon: icons[i] || Share2,
          hashtags: ['#Eventra', '#Networking', '#TechEvent']
        };
      }));
      toast({ title: 'Drafts ready' });
    } catch (e: any) {
      toast({ title: 'That did not work', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  /** Opens the network with the text filled in. The organizer presses post. */
  const handleShare = async (content: string, platform: string) => {
    const link = `${window.location.origin}/events/${eventId}`;
    const text = encodeURIComponent(content);
    if (platform.startsWith('X')) {
      window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(link)}`, '_blank', 'noopener');
    } else if (platform === 'LinkedIn') {
      window.open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${content}\n\n${link}`)}`, '_blank', 'noopener');
    } else {
      // Instagram has no share link for the web.
      await navigator.clipboard.writeText(`${content}\n\n${link}`);
      toast({ title: 'Text copied', description: 'Paste it into your new Instagram post.' });
      window.open('https://www.instagram.com/', '_blank', 'noopener');
    }
  };

  const handleCopy = (content: string, index: number) => {
    navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
    toast({ title: 'Copied' });
  };

  return (
    <Card className="bg-card border-border text-foreground">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Share2 className="h-5 w-5 text-muted-foreground" />
          Posts for social media
        </CardTitle>
        <CardDescription className="text-muted-foreground text-xs">
          Drafts to edit before you post them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!posts ? (
          <Button 
            className="w-full bg-primary hover:bg-primary"
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Write drafts
          </Button>
        ) : (
          <Tabs defaultValue={posts[0].platform} className="w-full">
            <TabsList className="bg-card border-border w-full justify-start overflow-x-auto h-auto p-1">
              {posts.map((p) => (
                <TabsTrigger key={p.platform} value={p.platform} className="text-xs data-[state=active]:bg-primary py-1 px-3">
                  <p.icon className="h-3 w-3 mr-1" />
                  {p.platform.split(' ')[0]}
                </TabsTrigger>
              ))}
            </TabsList>
            {posts.map((p, i) => (
              <TabsContent key={p.platform} value={p.platform} className="mt-4 space-y-4">
                <div className="bg-card rounded-xl p-4 border border-border relative group">
                  <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">{p.content}</p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {p.hashtags.map((h: string) => (
                      <span key={h} className="text-xs text-muted-foreground font-medium">{h}</span>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button 
                      size="sm" 
                      className="flex-1 bg-primary hover:bg-primary h-8 text-xs"
                      onClick={() => handleShare(p.content, p.platform)}
                    >
                      <Send className="h-3 w-3 mr-1" />
                      {p.platform === 'Instagram' ? 'Copy and open' : 'Open and share'}
                    </Button>
                    <Button 
                      variant="outline"
                      size="sm" 
                      className="h-8 border-border text-xs"
                      onClick={() => handleCopy(p.content + '\n\n' + p.hashtags.join(' '), i)}
                    >
                      {copiedIndex === i ? <Check className="h-3 w-3 text-data-positive" /> : <Copy className="h-3 w-3" />}
                    </Button>
                  </div>
                </div>
              </TabsContent>
            ))}
            <Button 
              variant="link" 
              size="sm" 
              className="text-muted-foreground text-xs w-full mt-2"
              onClick={() => setPosts(null)}
            >
              Regenerate
            </Button>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}

