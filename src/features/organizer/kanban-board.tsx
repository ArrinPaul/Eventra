'use client';

import { useCallback, useEffect, useState } from 'react';
import { MoreHorizontal, Plus } from 'lucide-react';
import { generateEventTasks } from '@/app/actions/ai-tasks';
import { getEventTasks, saveEventTasks } from '@/app/actions/kanban-tasks';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';

const COLUMNS = [
  { id: 'planning', label: 'To do' },
  { id: 'developing', label: 'Doing' },
  { id: 'reviewing', label: 'To check' },
  { id: 'finished', label: 'Done' },
];
const PRIORITIES: Record<string, string> = { high: 'Urgent', medium: 'Normal', low: 'Can wait' };
const EMPTY = { content: '', column: 'planning', priority: 'medium', estimatedDuration: '' };

interface Subtask { id?: string; content: string; completed?: boolean }
interface Task { id: string; taskId?: string | null; content: string; column: string; priority: string; estimatedDuration?: string | null; subtasks?: Subtask[] | null }
const idOf = (task: Task) => task.taskId || task.id;

export function KanbanBoard({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setTasks((await getEventTasks(eventId)) as Task[]);
    } catch {
      setFailed(true);
    }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  /** Shows the change at once, and goes back to the saved board when saving fails. */
  const save = async (updated: Task[]) => {
    setTasks(updated);
    const result = await saveEventTasks(eventId, updated).catch(() => ({ success: false }));
    if (!result.success) {
      toast({ title: 'The board was not saved', variant: 'destructive' });
      await load();
    }
    return result.success;
  };
  const change = (id: string, edit: (task: Task) => Task) => save(tasks!.map((t) => (idOf(t) === id ? edit(t) : t)));
  const move = (id: string, column: string) => change(id, (t) => ({ ...t, column }));

  const suggest = async () => {
    setWriting(true);
    const result = await generateEventTasks(eventId).catch(() => null);
    if (result?.success && result.tasks) {
      const drafts = result.tasks.map((task: any, i: number) => ({ ...task, id: `task-${Date.now()}-${i}` }));
      if (await save([...tasks!, ...drafts])) toast({ title: `${drafts.length} tasks added` });
    } else toast({ title: 'No tasks were added', description: result?.error, variant: 'destructive' });
    setWriting(false);
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const task = { ...form, content: form.content.trim(), estimatedDuration: form.estimatedDuration || 'TBD' };
    if (editing) change(editing, (t) => ({ ...t, content: task.content, priority: task.priority, estimatedDuration: task.estimatedDuration }));
    else save([...tasks!, { ...task, id: `task-${Date.now()}`, subtasks: [] }]);
    close();
  };
  const close = () => {
    setAdding(false);
    setEditing(null);
    setForm(EMPTY);
  };
  const edit = (task: Task) => {
    setForm({ content: task.content, column: task.column, priority: task.priority, estimatedDuration: task.estimatedDuration === 'TBD' ? '' : task.estimatedDuration ?? '' });
    setEditing(idOf(task));
    setAdding(true);
  };

  if (failed) return <LoadError what="the tasks" onRetry={load} />;
  if (!tasks) return <div className="grid gap-4 md:grid-cols-4">{COLUMNS.map((c) => <Skeleton key={c.id} className="h-64 rounded-xl" />)}</div>;

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setAdding(true)}><Plus />Add a task</Button>
        <Button size="sm" variant="outline" onClick={suggest} disabled={writing}>{writing ? 'Writing' : 'Suggest tasks with AI'}</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => {
          const inColumn = tasks.filter((t) => t.column === column.id);
          return (
            <section
              key={column.id}
              aria-label={column.label}
              className={cn('min-h-24 rounded-xl md:min-h-40 border p-3', over === column.id ? 'border-notion-ink bg-accent' : 'border-border bg-notion-sunken')}
              onDragOver={(e) => { e.preventDefault(); setOver(column.id); }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); if (dragged) move(dragged, column.id); setDragged(null); }}
            >
              <h2 className="flex justify-between px-1 pb-3 text-body-sm font-medium text-notion-ink">{column.label}<span className="tabular font-mono font-normal text-notion-ink-muted">{inColumn.length}</span></h2>
              <ul className="space-y-2">
                {inColumn.map((task) => {
                  const id = idOf(task);
                  const subtasks = task.subtasks ?? [];
                  return (
                    <li key={id} draggable onDragStart={() => setDragged(id)} onDragEnd={() => { setDragged(null); setOver(null); }} className="cursor-grab rounded-lg border border-border bg-card p-3 active:cursor-grabbing">
                      <div className="flex items-start gap-2">
                        <p className="min-w-0 flex-1 break-words text-body-sm text-notion-ink">{task.content}</p>
                        <DropdownMenu>
                          <DropdownMenuTrigger aria-label="Edit, move or delete" className="rounded-sm p-0.5 text-notion-ink-muted hover:bg-muted hover:text-notion-ink"><MoreHorizontal className="h-4 w-4" /></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => edit(task)}>Edit</DropdownMenuItem>
                            {COLUMNS.filter((c) => c.id !== column.id).map((c) => <DropdownMenuItem key={c.id} onSelect={() => move(id, c.id)}>Move to {c.label}</DropdownMenuItem>)}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onSelect={() => save(tasks.filter((t) => idOf(t) !== id))}>Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <p className="mt-1.5 text-caption text-notion-ink-muted">
                        <span className={cn(task.priority === 'high' && 'font-medium text-brand')}>{PRIORITIES[task.priority] ?? 'Normal'}</span>
                        {task.estimatedDuration && task.estimatedDuration !== 'TBD' && `, ${task.estimatedDuration}`}
                      </p>
                      {subtasks.length > 0 && (
                        <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
                          {subtasks.map((sub, i) => (
                            <li key={sub.id ?? i}>
                              <label className="flex items-start gap-2 text-caption text-notion-ink-secondary">
                                <Checkbox className="mt-0.5" checked={!!sub.completed} onCheckedChange={() => change(id, (t) => ({ ...t, subtasks: subtasks.map((s, j) => (i === j ? { ...s, completed: !s.completed } : s)) }))} />
                                <span className={cn(sub.completed && 'line-through')}>{sub.content}</span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <Dialog open={adding} onOpenChange={(open) => (open ? setAdding(true) : close())}>
        <DialogContent className="max-w-md">
          <form onSubmit={add} className="space-y-5">
            <DialogHeader><DialogTitle>{editing ? 'Edit the task' : 'Add a task'}</DialogTitle></DialogHeader>
            <div className="space-y-1.5"><Label htmlFor="task">What has to be done?</Label><Textarea id="task" required maxLength={1000} rows={3} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="priority">How urgent?</Label>
                <Select value={form.priority} onValueChange={(priority) => setForm({ ...form, priority })}>
                  <SelectTrigger id="priority"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(PRIORITIES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="duration">How long?</Label><Input id="duration" placeholder="2 days" value={form.estimatedDuration} onChange={(e) => setForm({ ...form, estimatedDuration: e.target.value })} /></div>
            </div>
            <DialogFooter><Button type="submit" disabled={!form.content.trim()}>{editing ? 'Save' : 'Add'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
