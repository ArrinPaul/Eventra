import type { Metadata } from 'next';
import { SearchClient } from '@/features/search/search-client';

export const metadata: Metadata = { title: 'Search' };

export default function SearchPage() {
  return <SearchClient />;
}
