'use client';

import React, { useState, useMemo } from 'react';
import { useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import {
  Users,
  Search,
  MoreHorizontal,
  Mail,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Edit,
  Download,
  RefreshCw,
  Eye,
  Calendar,
  Activity,
  TrendingUp,
  Award,
  MessageSquare,
  AlertTriangle,
  UserCheck,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/core/utils/utils';
import { listAdminUsers, setUserBan, updateAdminUserRole } from '@/app/actions/admin';

interface UserFilters {
  search: string;
  role: string;
  status: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export default function UserManagement() {
  const { toast } = useToast();
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [filters, setFilters] = useState<UserFilters>({
    search: '',
    role: 'all',
    status: 'all',
    sortBy: 'createdAt',
    sortOrder: 'desc'
  });
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [banReason, setBanReason] = useState('');
  
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [bannedCount, setBannedCount] = useState(0);
  const [usersRaw, setUsersRaw] = useState<any[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isMoreLoading, setIsMoreLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setIsInitialLoading(true);
      const result = await listAdminUsers({ 
        search: filters.search || undefined, 
        role: filters.role, 
        page: 1, 
        pageSize 
      });
      if (!mounted) return;
      setUsersRaw(result.users);
      setTotalCount(result.totalCount);
      setBannedCount(result.bannedCount);
      setPage(1);
      setIsInitialLoading(false);
    }

    load();
    return () => {
      mounted = false;
    };
  }, [filters.search, filters.role, pageSize]);

  const handleLoadMore = async () => {
    if (isMoreLoading) return;
    setIsMoreLoading(true);
    const nextPage = page + 1;
    try {
      const result = await listAdminUsers({ 
        search: filters.search || undefined, 
        role: filters.role, 
        page: nextPage, 
        pageSize 
      });
      setUsersRaw(prev => [...prev, ...result.users]);
      setTotalCount(result.totalCount);
      setBannedCount(result.bannedCount);
      setPage(nextPage);
    } catch (error) {
      console.error(error);
    } finally {
      setIsMoreLoading(false);
    }
  };

  const hasMore = usersRaw.length < totalCount;

  // Transform and filter (status filter still client-side for simplicity)
  const filteredUsers = useMemo(() => {
    let result = [...usersRaw].map((u: any) => ({
      ...u,
      createdAt: new Date(u.createdAt),
      lastActive: new Date(u.createdAt),
      eventsAttended: u.eventsAttended || 0,
      points: u.points || 0,
      status: u.status || 'active',
      photoURL: u.image || '',
    }));

    if (filters.status !== 'all') {
      result = result.filter(user => user.status === filters.status);
    }

    return result;
  }, [usersRaw, filters.status]);

  const stats = useMemo(() => ({
    total: totalCount,
    active: totalCount - bannedCount,
    banned: bannedCount,
  }), [totalCount, bannedCount]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-data-positive-soft text-data-positive';
      case 'suspended': return 'bg-data-warning-soft text-data-warning';
      case 'pending': return 'bg-muted text-muted-foreground';
      case 'banned': return 'bg-data-negative-soft text-data-negative';
      default: return 'bg-muted text-foreground';
    }
  };

  const handleChangeRole = async (userId: string, newRole: any) => {
    try {
      const result = await updateAdminUserRole(userId, newRole);
      if (!result.success) {
        toast({ title: 'Update failed', description: result.error, variant: 'destructive' });
        return;
      }
      setUsersRaw((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      toast({ title: 'Role updated' });
    } catch (e) {
      toast({ title: 'Update failed', variant: 'destructive' });
    }
  };

  const handleBan = async (userId: string, reason: string | null) => {
    try {
      const result = await setUserBan(userId, reason);
      if (!result.success) throw new Error(result.error);
      setUsersRaw((prev) => prev.map((u) => (u.id === userId ? { ...u, status: reason === null ? 'active' : 'banned' } : u)));
      setBannedCount((n) => n + (reason === null ? -1 : 1));
      toast({ title: reason === null ? 'User can sign in again' : 'User banned' });
    } catch (e) {
      toast({ title: 'Update failed', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
    }
  };

  const handleBanUser = async () => {
    if (!selectedUser || !banReason) return;
    await handleBan(selectedUser.id, banReason);
    setShowBanDialog(false);
    setBanReason('');
    setSelectedUser(null);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <Card className="p-4 text-foreground">
            <p className="text-2xl font-semibold">{stats.total}</p>
            <p className="text-xs text-muted-foreground text-foreground">Total users</p>
        </Card>
        <Card className="p-4 bg-data-positive-soft text-foreground">
            <p className="text-2xl font-semibold">{stats.active}</p>
            <p className="text-xs text-muted-foreground text-foreground">Active</p>
        </Card>
        <Card className="p-4 bg-destructive/10 text-foreground">
            <p className="text-2xl font-semibold">{stats.banned}</p>
            <p className="text-xs text-muted-foreground text-foreground">Banned</p>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4 justify-between">
            <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Search users" className="pl-10 text-foreground" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
            </div>
            <Select value={filters.role} onValueChange={(v) => setFilters({ ...filters, role: v })}>
                <SelectTrigger className="w-[140px] text-foreground"><SelectValue placeholder="Role" /></SelectTrigger>
                <SelectContent><SelectItem value="all">All roles</SelectItem><SelectItem value="admin">Admin</SelectItem><SelectItem value="organizer">Organizer</SelectItem><SelectItem value="attendee">Attendee</SelectItem></SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <Table>
            <TableHeader><TableRow><TableHead className="text-foreground">User</TableHead><TableHead className="text-foreground">Role</TableHead><TableHead className="text-foreground">Status</TableHead><TableHead className="text-foreground text-right">Points</TableHead><TableHead className="w-12"></TableHead></TableRow></TableHeader>
            <TableBody>
                {filteredUsers.map((user) => (
                <TableRow key={user.id} className="border-border">
                    <TableCell>
                        <div className="flex items-center gap-3 text-foreground">
                            <Avatar className="h-9 w-9"><AvatarImage src={user.photoURL} /><AvatarFallback>{user.name?.charAt(0) || '?'}</AvatarFallback></Avatar>
                            <div><p className="font-medium">{user.name || 'Unknown'}</p><p className="text-xs text-muted-foreground">{user.email}</p></div>
                        </div>
                    </TableCell>
                    <TableCell className="text-foreground capitalize">{user.role}</TableCell>
                    <TableCell><Badge className={cn("capitalize", getStatusColor(user.status))}>{user.status}</Badge></TableCell>
                    <TableCell className="text-right text-foreground font-mono">{user.points}</TableCell>
                    <TableCell>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="w-4 h-4 text-foreground" /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleChangeRole(user.id, 'admin')}>Set as admin</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleChangeRole(user.id, 'organizer')}>Set as organizer</DropdownMenuItem>
                                {(user.role === 'organizer' || user.role === 'admin') && (
                                  <DropdownMenuItem onClick={() => handleChangeRole(user.id, 'attendee')}>Remove {user.role} role</DropdownMenuItem>
                                )}
                                {user.status === 'banned' ? (
                                  <DropdownMenuItem onClick={() => handleBan(user.id, null)}>Lift ban</DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onClick={() => { setSelectedUser(user); setShowBanDialog(true); }} className="text-data-negative">Ban user</DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                </TableRow>
                ))}
            </TableBody>
        </Table>
      </Card>

      <div className="flex items-center justify-center text-foreground py-4">
        {hasMore && !isMoreLoading && (
          <Button variant="outline" size="sm" onClick={handleLoadMore}>
            Load more
          </Button>
        )}
        {isMoreLoading && (
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        )}
      </div>

      <AlertDialog open={showBanDialog} onOpenChange={setShowBanDialog}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Ban user</AlertDialogTitle><AlertDialogDescription>Are you sure you want to ban {selectedUser?.name}?</AlertDialogDescription></AlertDialogHeader>
          <div className="py-4"><Label>Ban reason</Label><Textarea placeholder="Reason..." value={banReason} onChange={(e) => setBanReason(e.target.value)} className="mt-2" /></div>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleBanUser} disabled={!banReason} className="bg-data-negative">Ban user</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

