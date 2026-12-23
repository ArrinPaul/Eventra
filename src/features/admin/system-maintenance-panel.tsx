'use client';

import React, { useState, useEffect } from 'react';
import { LoadError } from '@/components/shared/load-error';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  ShieldAlert, 
  Activity, 
  Database, 
  BrainCircuit, 
  Mail, 
  HardDrive, 
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings
} from 'lucide-react';
import { getSystemHealth, type SystemHealth } from '@/app/actions/health';
import { getSystemSettings, updateSystemSettings } from '@/app/actions/admin';
import type { SystemSettings } from '@/lib/settings';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';

export function SystemMaintenancePanel() {
  const { toast } = useToast();
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [healthData, settingsData] = await Promise.all([
        getSystemHealth(),
        getSystemSettings()
      ]);
      setHealth(healthData);
      setSettings(settingsData);
    } catch (e) {
      setLoadError(true);
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMaintenance = async (val: boolean) => {
    setUpdating(true);
    try {
      const result = await updateSystemSettings({ 
        maintenanceMode: val,
        lastMaintenanceAt: val ? null : new Date().toISOString()
      });
      if (!result.success) throw new Error(result.error);
      {
        setSettings(result.settings);
        toast({ 
          title: val ? 'Maintenance mode is on' : 'Maintenance mode is off',
          variant: val ? "destructive" : "default"
        });
      }
    } catch (e) {
      toast({ title: "Failed to update settings", variant: "destructive" });
    } finally {
      setUpdating(false);
    }
  };

  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case 'operational': return <CheckCircle2 className="w-4 h-4 text-data-positive" />;
      case 'unconfigured': return <AlertTriangle className="w-4 h-4 text-data-warning" />;
      case 'down': return <XCircle className="w-4 h-4 text-data-negative" />;
      default: return <Activity className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6 text-foreground">
      {loadError && <LoadError what="system settings" onRetry={loadData} compact />}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Maintenance Control */}
        <Card className={cn(
          "border-2 transition-colors",
          settings?.maintenanceMode ? "border-data-negative/30 bg-data-negative-soft" : "border-border bg-card"
        )}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className={cn(settings?.maintenanceMode ? "text-data-negative" : "text-primary")} />
              Maintenance mode
            </CardTitle>
            <CardDescription>
              Close Eventra to everyone except admins while you work on it.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl border border-border">
               <div className="space-y-0.5">
                  <Label className="text-base font-semibold">Maintenance mode</Label>
                  <p className="text-xs text-muted-foreground">People see a &quot;back soon&quot; page.</p>
               </div>
               <Switch 
                 checked={settings?.maintenanceMode || false} 
                 onCheckedChange={handleToggleMaintenance}
                 disabled={updating || loading}
               />
            </div>
            
            {settings?.lastMaintenanceAt && !settings.maintenanceMode && (
              <p className="text-xs text-muted-foreground font-semibold text-center">
                Last used {new Date(settings.lastMaintenanceAt).toLocaleString()}
              </p>
            )}
          </CardContent>
        </Card>

        {/* System Health */}
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="text-primary" />
                System health
              </CardTitle>
              <CardDescription>Checked when you open this page.</CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={loadData} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
             <div className="divide-y divide-border/50">
                {[
                  { name: 'Primary Database', id: 'database', icon: <Database className="w-4 h-4" />, status: health?.database.status, detail: health?.database.latency ? `${health.database.latency}ms` : 'N/A' },
                  { name: 'Neural Engine', id: 'ai', icon: <BrainCircuit className="w-4 h-4" />, status: health?.ai.status, detail: health?.ai.model },
                  { name: 'Broadcast Layer', id: 'email', icon: <Mail className="w-4 h-4" />, status: health?.email.status, detail: health?.email.provider },
                  { name: 'Asset Storage', id: 'storage', icon: <HardDrive className="w-4 h-4" />, status: health?.storage.status, detail: 'Base64/Local' },
                ].map((service) => (
                  <div key={service.id} className="p-4 flex items-center justify-between">
                     <div className="flex items-center gap-3">
                        <div className="p-2 bg-muted/50 rounded-lg text-muted-foreground">{service.icon}</div>
                        <div>
                           <p className="text-sm font-semibold">{service.name}</p>
                           <p className="text-xs text-muted-foreground font-semibold">{service.detail}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-2 bg-muted/30 px-3 py-1 rounded-full border border-border/50">
                        <StatusIcon status={service.status || 'unknown'} />
                        <span className="text-xs font-semibold">{service.status || 'Checking...'}</span>
                     </div>
                  </div>
                ))}
             </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
