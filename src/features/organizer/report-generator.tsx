'use client';

import { useEffect, useState } from 'react';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { generateAndSaveReport, getEventReports } from '@/app/actions/reports';
import { format } from 'date-fns';
import jsPDF from 'jspdf';

const SECTIONS = [
  { key: 'executiveSummary', title: 'In short' },
  { key: 'performanceAnalysis', title: 'Numbers' },
  { key: 'feedbackAnalysis', title: 'What people said' },
  { key: 'keyAchievements', title: 'What went well' },
  { key: 'recommendations', title: 'Next time' },
];

export function ReportGenerator({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [highlights, setHighlights] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadReports();
  }, [eventId]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadReports = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await getEventReports(eventId);
      setReports(data);
      if (data.length > 0 && data[0].generatedContent) {
        try {
          setReport(JSON.parse(data[0].generatedContent as string));
        } catch {
          setReport(null);
        }
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const highlightsList = highlights.split('\n').filter(h => h.trim());
      const result = await generateAndSaveReport(eventId, highlightsList.length > 0 ? highlightsList : undefined);
      if (result.success && result.report) {
        setReport(result.report);
        toast({ title: 'Report is ready' });
        loadReports();
      } else {
        const errMsg = 'error' in result ? result.error : 'Generation failed';
        toast({ title: 'The report was not written', description: errMsg, variant: 'destructive' });
      }
    } catch (e) {
      toast({ title: 'The report was not written', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const handleExportPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    let y = 20;

    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text(report.eventTitle || 'Event report', 105, y, { align: 'center' });
    y += 15;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Written: ${format(new Date(report.generatedAt), 'PPpp')}`, 105, y, { align: 'center' });
    y += 10;
    doc.text(`${report.totalAttendees} attendees${report.averageRating ? `, rated ${report.averageRating.toFixed(1)} of 5` : ''}`, 105, y, { align: 'center' });
    y += 15;

    for (const section of SECTIONS) {
      if (!report[section.key]) continue;
      if (y > 260) { doc.addPage(); y = 20; }

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(section.title, 20, y);
      y += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(report[section.key], 170);
      for (const line of lines) {
        if (y > 280) { doc.addPage(); y = 20; }
        doc.text(line, 20, y);
        y += 5;
      }
      y += 10;
    }

    doc.save(`event-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  if (loadError) return <LoadError what="the reports" onRetry={loadReports} />;
  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="max-w-3xl space-y-6">
      {report ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex-1 text-body-sm text-notion-ink-secondary">
              {report.totalAttendees} attendees{report.averageRating > 0 && `, rated ${report.averageRating.toFixed(1)} of 5`}. Written by AI from your numbers and feedback, so read it before you share it.
            </p>
            <Button size="sm" variant="outline" onClick={() => setReport(null)}>Write a new one</Button>
            <Button size="sm" onClick={handleExportPDF}>Download PDF</Button>
          </div>
          <article className="space-y-6 rounded-xl border border-border bg-card p-6">
            {SECTIONS.filter(({ key }) => report[key]).map(({ key, title }) => (
              <section key={key}>
                <h2 className="text-h3 text-notion-ink">{title}</h2>
                <p className="mt-2 whitespace-pre-wrap text-body-md text-notion-ink-secondary">{report[key]}</p>
              </section>
            ))}
          </article>
        </>
      ) : (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <Label htmlFor="highlights">What went well? (optional)</Label>
            <Textarea id="highlights" placeholder="One thing per line" rows={4} value={highlights} onChange={(e) => setHighlights(e.target.value)} />
          </div>
          <Button onClick={handleGenerate} disabled={generating}>{generating ? 'Writing' : 'Write the report'}</Button>
          <p className="text-caption text-notion-ink-muted">AI writes it from your registrations, check-ins and feedback.</p>
        </div>
      )}

      {reports.length > 1 && (
        <section>
          <h2 className="text-h3 text-notion-ink">Earlier reports</h2>
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-4 text-body-sm">
                {format(new Date(r.createdAt), 'd MMM yyyy, HH:mm')}
                <Button size="sm" variant="ghost" onClick={() => { try { setReport(JSON.parse(r.generatedContent)); } catch { toast({ title: 'This report cannot be opened', variant: 'destructive' }); } }}>Open</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
