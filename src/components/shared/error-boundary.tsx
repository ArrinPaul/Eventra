'use client';

import React, { Component, type ReactNode } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { reasonOf } from '@/lib/reason';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Next.js says "not found" and "go elsewhere" by throwing. Those are not crashes, so pass them on.
    unstable_rethrow(error);
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
    this.props.onError?.(error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <Card className="bg-destructive/10 border-data-negative/30 text-foreground m-4">
          <CardContent className="p-6 flex flex-col items-center text-center gap-4">
            <AlertTriangle className="h-10 w-10 text-destructive" />
            <div>
              <h3 className="font-semibold text-lg">Something went wrong</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {reasonOf(this.state.error) ?? 'Please try again.'}
              </p>
            </div>
            <Button
              variant="outline"
              className="border-data-negative/30 text-destructive hover:bg-destructive/10"
              onClick={this.handleReset}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Try again
            </Button>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

