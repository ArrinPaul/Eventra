import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicFooter, PublicHeader } from '@/components/layout/public-header';
import { LEGAL_DOCUMENTS, LEGAL_UPDATED } from '@/features/legal/documents';

type Props = { params: Promise<{ doc: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LEGAL_DOCUMENTS.map(({ slug }) => ({ doc: slug }));
const find = async ({ params }: Props) => {
  const { doc } = await params;
  return LEGAL_DOCUMENTS.find(({ slug }) => slug === doc) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { title, summary } = await find(props);
  return { title, description: summary };
}

/** Marks a detail that nobody has filled in yet, so it cannot be overlooked. */
const Text = ({ children }: { children: string }) => children.split(/(\[[^\]]+\])/).map((part, i) => (part.startsWith('[') ? <mark key={i}>{part}</mark> : part));

export default async function LegalPage(props: Props) {
  const doc = await find(props);
  return (
    <div className="visitor min-h-screen bg-background text-notion-ink">
      <PublicHeader />
      <div className="mx-auto grid w-full max-w-[1360px] gap-10 px-4 pb-20 pt-6 md:px-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16 lg:pt-12">
        <nav aria-label="Legal pages" className="order-last lg:order-none">
          <ul className="space-y-1 border-t border-border pt-4 text-[15px] lg:sticky lg:top-8 lg:border-0 lg:pt-3">
            {LEGAL_DOCUMENTS.map(({ slug, title }) => (
              <li key={slug}><Link href={`/legal/${slug}`} aria-current={slug === doc.slug ? 'page' : undefined} className="block py-1.5 underline-offset-4 hover:underline aria-[current]:font-semibold aria-[current]:underline">{title}</Link></li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 max-w-[720px]">
          <h1 className="text-balance font-poster text-[clamp(44px,8vw,88px)] uppercase leading-[1.05]">{doc.title}</h1>
          <p className="mt-4 text-[19px] leading-[1.5]">{doc.summary}</p>
          <p className="mt-2 text-[15px] text-notion-ink-secondary">Last changed on {LEGAL_UPDATED}</p>
          {doc.sections.map(({ title, text, list, table }) => (
            <section key={title} className="mt-10 space-y-4 text-[17px] leading-[1.6]">
              <h2 className="text-[22px] font-semibold leading-tight">{title}</h2>
              {text?.map((line) => <p key={line}><Text>{line}</Text></p>)}
              {list && <ul className="list-disc space-y-2 pl-5 marker:text-primary">{list.map((line) => <li key={line}><Text>{line}</Text></li>)}</ul>}
              {table && (
                <div tabIndex={0} role="region" aria-label={title} className="overflow-x-auto border-y-2 border-notion-ink">
                  <table className="w-full min-w-[520px] text-left text-[15px] leading-[1.5]">
                    <thead><tr>{table.head.map((cell) => <th key={cell} scope="col" className="py-3 pr-6 font-semibold">{cell}</th>)}</tr></thead>
                    <tbody>{table.rows.map((row) => <tr key={row[0]} className="border-t border-border align-top">{row.map((cell) => <td key={cell} className="py-3 pr-6">{cell}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </main>
      </div>
      <PublicFooter />
    </div>
  );
}
