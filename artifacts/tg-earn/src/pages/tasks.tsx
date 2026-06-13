import React, { useRef, useState } from "react";
import { useTelegram } from "@/lib/telegram";
import {
  useGetTasks, getGetTasksQueryKey,
  useGetSettings,
  getGetMyStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle, ExternalLink, ListTodo, Loader2,
  Clock, XCircle, Upload, ImageIcon, Plus, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Task = {
  id: number; title: string; description: string; reward: number;
  url?: string | null; isActive: boolean; completed: boolean;
  submissionStatus: "none" | "pending" | "approved" | "rejected";
  category: string;
  createdAt: string;
};

type Category = "all" | "telegram" | "whatsapp" | "others";

const CATEGORIES: { value: Category; label: string; emoji: string }[] = [
  { value: "all", label: "All", emoji: "⚡" },
  { value: "telegram", label: "Telegram", emoji: "✈️" },
  { value: "whatsapp", label: "WhatsApp", emoji: "💬" },
  { value: "others", label: "Others", emoji: "🌐" },
];

function statusBadge(status: Task["submissionStatus"], completed: boolean) {
  if (completed || status === "approved") {
    return (
      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 h-7 px-2 text-[10px] gap-1">
        <CheckCircle className="w-3 h-3" /> Done
      </Badge>
    );
  }
  if (status === "pending") {
    return (
      <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20 h-7 px-2 text-[10px] gap-1">
        <Clock className="w-3 h-3" /> Review
      </Badge>
    );
  }
  return null;
}

export default function Tasks() {
  const { user } = useTelegram();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeCategory, setActiveCategory] = useState<Category>("all");

  const [proofTask, setProofTask] = useState<Task | null>(null);
  const [proofImg, setProofImg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: tasks, isLoading } = useGetTasks(
    { telegramId: user?.id || "" },
    { query: { enabled: !!user?.id, queryKey: getGetTasksQueryKey({ telegramId: user?.id || "" }) } }
  );

  const { data: settings } = useGetSettings();

  const filteredTasks = (tasks as Task[] | undefined)?.filter((t) => {
    if (activeCategory === "all") return true;
    return (t.category || "telegram") === activeCategory;
  });

  const openProofDialog = (task: Task) => {
    setProofTask(task);
    setProofImg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Please upload an image under 5 MB.", variant: "destructive", duration: 3000 });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProofImg(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async () => {
    if (!proofTask || !proofImg || !user?.id) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${proofTask.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramId: user.id, proofData: proofImg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit proof");

      toast({ title: "Proof Submitted!", description: "Your submission is under review.", duration: 3000 });
      setProofTask(null);
      setProofImg(null);
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ telegramId: user.id }) });
      queryClient.invalidateQueries({ queryKey: getGetMyStatsQueryKey({ telegramId: user.id }) });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="relative px-5 pt-10 pb-5 overflow-hidden"
        style={{ background: "linear-gradient(160deg, hsl(222 28% 10%) 0%, hsl(201 80% 8%) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 70% 50%, hsl(201 100% 46% / 0.1) 0%, transparent 65%)" }} />
        <div className="relative flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "hsl(201 100% 46% / 0.15)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
            <ListTodo className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white leading-tight">Tasks</h1>
            <p className="text-xs mt-0.5" style={{ color: "hsl(201 40% 65%)" }}>Complete tasks & earn TON</p>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 px-4 py-3 overflow-x-auto shrink-0" style={{ scrollbarWidth: "none" }}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            onClick={() => setActiveCategory(cat.value)}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border",
              activeCategory === cat.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:border-primary/30"
            )}
            style={activeCategory === cat.value ? { boxShadow: "0 0 12px -3px hsl(201 100% 46% / 0.6)" } : undefined}
          >
            <span>{cat.emoji}</span>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto pb-6 px-4 space-y-2">
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="bg-card p-3 rounded-xl border border-border">
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-full mb-3" />
              <div className="flex justify-between items-center">
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-8 w-20" />
              </div>
            </div>
          ))
        ) : filteredTasks?.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card/50 rounded-xl border border-border/50">
            <ListTodo className="w-7 h-7 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No tasks in this category.</p>
          </div>
        ) : (
          filteredTasks?.map((task) => {
            const isDone = task.completed || task.submissionStatus === "approved";
            const isPending = task.submissionStatus === "pending";
            const isRejected = task.submissionStatus === "rejected";

            return (
              <div
                key={task.id}
                className={cn(
                  "bg-card p-3 rounded-xl border transition-colors flex flex-col gap-2",
                  isDone ? "border-emerald-500/20 opacity-70" : isPending ? "border-amber-500/20" : "border-card-border hover:border-primary/30"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm leading-tight truncate">{task.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>
                  </div>
                  <div className="font-mono font-bold text-primary text-xs shrink-0 px-2 py-0.5 rounded-md"
                    style={{ background: "hsl(201 100% 46% / 0.1)", border: "1px solid hsl(201 100% 46% / 0.15)" }}>
                    +ꘜ{task.reward.toFixed(4)}
                  </div>
                </div>

                {isRejected && (
                  <div className="flex items-center gap-1.5 text-xs text-destructive bg-destructive/10 px-2.5 py-1.5 rounded-lg">
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    Proof rejected — please resubmit.
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  {task.url && !isDone && (
                    <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs" asChild>
                      <a href={task.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-3 h-3 mr-1" /> Open
                      </a>
                    </Button>
                  )}

                  {isDone ? (
                    statusBadge(task.submissionStatus, task.completed)
                  ) : isPending ? (
                    statusBadge("pending", false)
                  ) : (
                    <Button
                      size="sm"
                      className="h-7 px-2.5 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-1"
                      onClick={() => openProofDialog(task)}
                    >
                      <Upload className="w-3 h-3" />
                      {isRejected ? "Re-submit" : "Done"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {settings?.addTaskUrl && (
          <a
            href={settings.addTaskUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-center gap-3 rounded-xl p-3 transition-colors"
            style={{
              background: "hsl(201 100% 46% / 0.06)",
              border: "1px solid hsl(201 100% 46% / 0.18)"
            }}
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{ background: "hsl(201 100% 46% / 0.12)", border: "1px solid hsl(201 100% 46% / 0.2)" }}>
              <Plus className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-xs text-foreground">Add a Task or Promote Your Link</div>
              <div className="text-xs text-muted-foreground mt-0.5">Reach thousands of users</div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
          </a>
        )}
      </div>

      {/* Proof Upload Dialog */}
      <Dialog open={!!proofTask} onOpenChange={(open) => { if (!open) { setProofTask(null); setProofImg(null); } }}>
        <DialogContent className="max-w-[90%] rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Proof</DialogTitle>
            <DialogDescription>
              Take a screenshot showing you completed <strong>{proofTask?.title}</strong> and upload it below.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={handleFileChange} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "w-full h-36 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 transition-colors",
                proofImg ? "border-primary/40 bg-primary/5" : "border-border hover:border-primary/40 bg-muted/30"
              )}
            >
              {proofImg ? (
                <img src={proofImg} alt="Proof preview" className="h-full w-full object-contain rounded-xl p-1" />
              ) : (
                <>
                  <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                  <div className="text-sm text-muted-foreground text-center">
                    <span className="font-medium text-foreground">Tap to choose image</span>
                    <br />
                    Screenshot from your phone
                  </div>
                </>
              )}
            </button>
            {proofImg && (
              <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => fileRef.current?.click()}>
                Change Image
              </Button>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setProofTask(null); setProofImg(null); }} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleSubmitProof} disabled={!proofImg || isSubmitting} className="bg-primary text-primary-foreground font-bold">
              {isSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting...</> : "Submit Proof"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
