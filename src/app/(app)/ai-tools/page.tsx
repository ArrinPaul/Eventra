import type { Metadata } from 'next';
import { AIToolsClient } from '@/features/ai/ai-tools-client';

export const metadata: Metadata = { title: 'Writing help', description: 'Turn rough notes into a summary, or a description into a diagram.' };

export default function AIToolsPage() {
  return <AIToolsClient />;
}
