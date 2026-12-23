'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Loader2, Sparkles, TrendingUp, AlertCircle, Info, CheckCircle2 } from 'lucide-react';
import { getPredictiveAttendance } from '@/app/actions/event-insights';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/core/utils/utils';

export function AttendancePredictor({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);

  const handlePredict = async () => {
    setLoading(true);
    try {
      const result = await getPredictiveAttendance(eventId);
      setPrediction({ predictedShowRate: result.showRate * 100, predictedAttendance: result.predictedTotal, insights: result.factors });
    } catch (e: any) {
      toast({ title: 'Prediction failed', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-card border-border text-foreground">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-data-positive" />
          How many will come
        </CardTitle>
        <CardDescription className="text-muted-foreground text-xs">
          Worked out from your finished events.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!prediction ? (
          <Button 
            className="w-full bg-data-positive hover:bg-data-positive"
            onClick={handlePredict}
            disabled={loading}
          >
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Work it out
          </Button>
        ) : (
          <div className="space-y-6 animate-in fade-in">
            <div className="text-center p-4 bg-data-positive-soft rounded-2xl border border-data-positive/30">
              <p className="text-xs text-data-positive font-semibold mb-1">Likely to come</p>
              <p className="text-h1 font-semibold text-foreground">{prediction.predictedShowRate.toFixed(0)}%</p>
              <div className="mt-3 space-y-1">
                <Progress value={prediction.predictedShowRate} className="h-1.5 bg-card" />
                <p className="text-xs text-muted-foreground">
                  Estimated {prediction.predictedAttendance} attendees
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
                <Info className="h-3 w-3" /> Based on
              </p>
              <ul className="space-y-2">
                {prediction.insights.map((insight: string, i: number) => (
                  <li key={i} className="text-xs text-muted-foreground flex gap-2">
                    <span className="text-data-positive mt-0.5">•</span>
                    {insight}
                  </li>
                ))}
              </ul>
            </div>

            <Button 
              variant="ghost" 
              size="sm" 
              className="text-muted-foreground text-xs w-full"
              onClick={() => setPrediction(null)}
            >
              Work it out again
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

