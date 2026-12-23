import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
      <div className="bg-primary/10 p-6 rounded-full mb-6">
        <WifiOff className="h-12 w-12 text-primary" />
      </div>
      <h1 className="text-h1 font-semibold mb-4">You are offline</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        Pages you opened before may still work. We will reconnect when your internet is back.
      </p>
      <div className="flex flex-col sm:flex-row gap-4">
        <Button asChild className="bg-primary hover:bg-primary/90">
          <Link href="/">Try again</Link>
        </Button>
        <Button asChild variant="outline" className="border-border">
          <Link href="/my-events">My events</Link>
        </Button>
      </div>
    </div>
  );
}

