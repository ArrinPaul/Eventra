import { AIToolsClient } from '@/features/ai/ai-tools-client';

export const metadata = {
  title: 'Writing help',
  description: 'Turn rough notes into a summary, or a description into a diagram.',
};

export default function AIToolsPage() {
  return <AIToolsClient />;
}
