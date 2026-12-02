import { useState } from "react";
import type { OpenLoop } from "@shared/schema";
import { isActive, sortForToday, type LoopStatus } from "@shared/open-loops";
import Header from "@/components/Header";
import BottomNavigation from "@/components/BottomNavigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OpenLoopForm, type OpenLoopFormValues } from "@/components/OpenLoopForm";
import { OpenLoopItem, type OpenLoopActions } from "@/components/OpenLoopItem";
import { useOpenLoops } from "@/hooks/useOpenLoops";
import { useToast } from "@/hooks/use-toast";

export default function OpenLoopsPage() {
  const { loops, isLoading, error, create, update, remove } = useOpenLoops();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OpenLoop | null>(null);
  const [deleting, setDeleting] = useState<OpenLoop | null>(null);

  const active = sortForToday(loops);
  const closed = loops
    .filter((l) => !isActive(l))
    .sort((a, b) => new Date(b.resolvedAt ?? b.updatedAt ?? 0).getTime() - new Date(a.resolvedAt ?? a.updatedAt ?? 0).getTime());

  const fail = (msg: string) => () => toast({ title: msg, description: "Please try again.", variant: "destructive" });

  const save = (values: OpenLoopFormValues) => {
    const done = () => { setFormOpen(false); setEditing(null); };
    if (editing) update.mutate({ id: editing.id, ...values, dueDate: values.dueDate as any }, { onSuccess: done, onError: fail("Couldn't save changes") });
    else create.mutate({ ...values, status: "open", dueDate: values.dueDate as any }, { onSuccess: done, onError: fail("Couldn't add that") });
  };

  const actions: OpenLoopActions = {
    onEdit: (loop) => { setEditing(loop); setFormOpen(true); },
    onStatus: (loop, status: LoopStatus, outcome) =>
      update.mutate(
        { id: loop.id, status, ...(outcome !== undefined ? { outcome } : {}) },
        { onError: fail("Couldn't update that") },
      ),
    onDelete: (loop) => setDeleting(loop),
  };

  return (
    <div className="flex flex-col min-h-screen bg-neutral-50">
      <Header title="Open Loops" />
      <main className="flex-grow pt-20 pb-24">
        <div className="px-4 py-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-neutral-600">
              Things you're waiting to see resolved, so nothing slips through the cracks.
            </p>
            <Button className="min-h-11 shrink-0" onClick={() => { setEditing(null); setFormOpen(true); }}>Add</Button>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-700">Couldn't load your open loops. Please refresh.</p>
          ) : isLoading ? (
            <p className="text-sm text-neutral-500">Loading…</p>
          ) : (
            <Tabs defaultValue="active">
              <TabsList className="w-full">
                <TabsTrigger value="active" className="flex-1 min-h-11">Open ({active.length})</TabsTrigger>
                <TabsTrigger value="closed" className="flex-1 min-h-11">Closed ({closed.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="active">
                {active.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-center text-sm text-neutral-600">
                    <p className="font-medium text-neutral-800">Nothing open right now.</p>
                    <p className="mt-1">Add a referral, callback, form, or result you're waiting on.</p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {active.map((l) => <OpenLoopItem key={l.id} loop={l} actions={actions} />)}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="closed">
                {closed.length === 0 ? (
                  <p className="p-4 text-center text-sm text-neutral-500">Closed loops will show here.</p>
                ) : (
                  <ul className="space-y-3">
                    {closed.map((l) => <OpenLoopItem key={l.id} loop={l} actions={actions} />)}
                  </ul>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </main>

      <OpenLoopForm open={formOpen} onOpenChange={(o) => { setFormOpen(o); if (!o) setEditing(null); }}
        initial={editing} onSubmit={save} saving={create.isPending || update.isPending} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this loop?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.title}" will be permanently deleted. To keep a record, close it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction className="min-h-11"
              onClick={() => deleting && remove.mutate(deleting.id, { onError: fail("Couldn't delete that") })}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BottomNavigation />
    </div>
  );
}
