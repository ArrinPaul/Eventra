'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Zap } from 'lucide-react';
import { getChallenges, joinChallenge, type Challenge } from '@/app/actions/challenges';
import { LoadError } from '@/components/shared/load-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';

export default function ChallengesHub() {
  const { toast } = useToast();
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setChallenges(await getChallenges());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleJoin = async (id: string) => {
    setJoining(id);
    try {
      const result = await joinChallenge(id);
      if (!result.success) throw new Error(result.error);
      await load();
    } catch {
      toast({ title: 'You could not join this challenge', variant: 'destructive' });
    } finally {
      setJoining(null);
    }
  };

  if (failed) return <LoadError what="challenges" onRetry={load} />;
  if (!challenges) return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {challenges.map((challenge) => (
        <Card key={challenge.id}>
          <CardContent className="space-y-5 p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-xl font-bold">{challenge.title}</h3>
                <p className="text-sm text-muted-foreground">{challenge.description}</p>
              </div>
              <Badge variant="secondary" className="shrink-0"><Zap className="mr-1 h-3 w-3" /> {challenge.xpReward} XP</Badge>
            </div>
            {challenge.joined && (
              <div className="space-y-2">
                <Progress value={(challenge.progress / challenge.target) * 100} className="h-2" />
                <p className="text-sm text-muted-foreground">{challenge.progress} of {challenge.target}</p>
              </div>
            )}
            {challenge.completed ? (
              <p className="flex items-center gap-2 font-medium text-success"><CheckCircle2 className="h-4 w-4" /> Done, reward received</p>
            ) : !challenge.joined && (
              <Button className="w-full" onClick={() => handleJoin(challenge.id)} disabled={joining !== null}>
                {joining === challenge.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Join challenge
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
