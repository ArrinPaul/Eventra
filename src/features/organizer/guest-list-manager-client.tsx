'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  UserPlus, 
  FileUp, 
  Download, 
  Loader2,
  Users,
  CheckCircle2,
  AlertCircle,
  Table as TableIcon,
  Trash2,
  Info
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getAttendeeExport, importAttendees } from '@/app/actions/registrations';
import { ExportButton } from '@/components/shared/export-button';
import Papa from 'papaparse';

interface GuestListManagerProps {
  eventId: string;
  eventTitle: string;
}

export function GuestListManagerClient({ eventId, eventTitle }: GuestListManagerProps) {
  const { toast } = useToast();
  const [isImporting, setIsInviting] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [importResults, setImportResults] = useState<{ success: number, failed: number, errors: string[] } | null>(null);

  const [attendees, setAttendees] = useState<Awaited<ReturnType<typeof getAttendeeExport>>>([]);
  const loadAttendees = useCallback(() => {
    getAttendeeExport(eventId).then(setAttendees).catch(() => setAttendees([]));
  }, [eventId]);
  useEffect(loadAttendees, [loadAttendees, importResults]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setPreviewData(results.data.slice(0, 10)); // Show first 10 for preview
        toast({ title: 'File read', description: `Found ${results.data.length} records.` });
      }
    });
  };

  const handleImport = async () => {
    const fileInput = document.getElementById('csv-upload') as HTMLInputElement;
    const file = fileInput?.files?.[0];
    if (!file) return;

    setIsInviting(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data as any[];
        const guestList = rows.map(row => ({
          email: row.email || row.Email,
          name: row.name || row.Name,
        })).filter(g => !!g.email);

        try {
          const res = await importAttendees(eventId, guestList);
          setImportResults(res);
          toast({ 
            title: 'Import complete', 
            description: `Successfully imported ${res.success} guests.` 
          });
        } catch (error: any) {
          toast({ title: 'Import failed', description: error.message, variant: "destructive" });
        } finally {
          setIsInviting(false);
        }
      }
    });
  };

  const downloadTemplate = () => {
    const csvContent = "email,name\nguest@example.com,John Doe\n";
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = "eventra_guest_template.csv";
    link.click();
  };

  return (
    <div className="space-y-8 text-foreground">
      {attendees.length > 0 && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{attendees.length} people on the list</p>
          <ExportButton data={attendees} filename="attendees" title={`Attendees of ${eventTitle}`} />
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Upload Card */}
        <Card className="bg-card border-border text-foreground">
          <CardHeader>
            <CardTitle className="text-xl font-semibold flex items-center gap-2">
              <FileUp size={20} className="text-data-positive" />
              Import guests
            </CardTitle>
            <CardDescription>Register many people at once for {eventTitle}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
             <div className="p-6 border-2 border-dashed border-border rounded-xl bg-card text-center space-y-4">
                <Users className="mx-auto h-12 w-12 text-muted-foreground" />
                <div className="space-y-2">
                   <p className="text-sm font-semibold">Select CSV file</p>
                   <p className="text-xs text-muted-foreground">Columns required: email, name (optional)</p>
                </div>
                <Input 
                  id="csv-upload"
                  type="file" 
                  accept=".csv" 
                  onChange={handleFileChange}
                  className="bg-card border-border"
                />
             </div>

             <div className="flex gap-4">
                <Button variant="outline" className="flex-1 border-border" onClick={downloadTemplate}>
                   <Download className="w-4 h-4 mr-2" /> Template
                </Button>
                <Button 
                  className="flex-[2] bg-data-positive hover:bg-data-positive text-foreground" 
                  onClick={handleImport}
                  disabled={isImporting || previewData.length === 0}
                >
                  {isImporting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                  Import guests
                </Button>
             </div>
          </CardContent>
        </Card>

        {/* Preview / Results Card */}
        <Card className="bg-card border-border text-foreground overflow-hidden">
          <CardHeader className="border-b border-border/50">
             <CardTitle className="text-sm font-semibold flex items-center gap-2">
                {importResults ? <Info size={16} className="text-primary" /> : <TableIcon size={16} className="text-muted-foreground" />}
                {importResults ? 'Import summary' : 'First 10 rows'}
             </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
             {importResults ? (
               <div className="p-6 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                     <div className="p-4 rounded-lg bg-data-positive-soft border border-data-positive/30 text-center">
                        <p className="text-xs text-muted-foreground font-semibold mb-1">Saved</p>
                        <p className="text-h1 font-semibold text-data-positive">{importResults.success}</p>
                     </div>
                     <div className="p-4 rounded-lg bg-destructive/10 border border-data-negative/30 text-center">
                        <p className="text-xs text-muted-foreground font-semibold mb-1">Failed</p>
                        <p className="text-h1 font-semibold text-destructive">{importResults.failed}</p>
                     </div>
                  </div>

                  {importResults.errors.length > 0 && (
                    <div className="space-y-2">
                       <p className="text-xs font-semibold text-muted-foreground">What went wrong</p>
                       <div className="max-h-48 overflow-y-auto rounded-lg bg-background/40 border border-border/50 p-3 font-mono text-xs text-destructive">
                          {importResults.errors.map((err, i) => <div key={i}>{err}</div>)}
                       </div>
                    </div>
                  )}

                  <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setImportResults(null)}>
                     Choose another file
                  </Button>
               </div>
             ) : previewData.length > 0 ? (
                <div className="divide-y divide-white/5">
                   {previewData.map((row, i) => (
                     <div key={i} className="px-6 py-3 flex justify-between items-center hover:bg-card transition-colors">
                        <div>
                           <p className="text-sm font-semibold">{row.name || 'No name'}</p>
                           <p className="text-xs text-muted-foreground">{row.email}</p>
                        </div>
                        <Badge variant="outline" className="text-xs border-border opacity-50">Row {i + 1}</Badge>
                     </div>
                   ))}
                </div>
             ) : (
                <div className="py-24 text-center text-muted-foreground">
                   <p className="text-sm">Choose a file to see it here.</p>
                </div>
             )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
