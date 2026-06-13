import React, { useState } from "react";
import { useTelegram } from "@/lib/telegram";
import {
  useGetAdminStats, getGetAdminStatsQueryKey,
  useGetSettings,
  useUpdateAdminSettings,
  useGetAdminWithdrawals, getGetAdminWithdrawalsQueryKey,
  useApproveWithdrawal,
  useRejectWithdrawal,
  useGetTasks, getGetTasksQueryKey,
  useCreateTask,
  useDeleteTask,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ShieldAlert, Users, TrendingUp, Wallet, ListTodo, Check, X,
  Loader2, Plus, Trash2, Radio, Search, Ban, CircleCheck, DollarSign,
  MessageSquare, ChevronLeft, UserCircle, ClipboardCheck,
  ToggleLeft, ToggleRight, Gift, Unlock, Trophy, Image, Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function Admin() {
  const { user } = useTelegram();
  const adminTelegramId = user?.id || "";

  const { error: statsError } = useGetAdminStats(
    { adminTelegramId },
    { query: { enabled: !!adminTelegramId, queryKey: getGetAdminStatsQueryKey({ adminTelegramId }), retry: false } }
  );

  const isUnauthorized = !!statsError && (statsError as any)?.response?.status === 403;

  if (isUnauthorized) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <ShieldAlert className="w-16 h-16 text-destructive mb-4" />
        <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
        <p className="text-muted-foreground">You do not have permission to view this page.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-5 pt-10">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          Admin Panel <ShieldAlert className="w-5 h-5 text-primary" />
        </h1>
      </header>

      <Tabs defaultValue="stats" className="flex-1 flex flex-col min-h-0">
        <TabsList className="grid grid-cols-5 mb-1 h-auto shrink-0">
          <TabsTrigger value="stats"       className="text-[10px] py-2">Stats</TabsTrigger>
          <TabsTrigger value="settings"    className="text-[10px] py-2">Settings</TabsTrigger>
          <TabsTrigger value="payouts"     className="text-[10px] py-2">Payouts</TabsTrigger>
          <TabsTrigger value="tasks"       className="text-[10px] py-2">Tasks</TabsTrigger>
          <TabsTrigger value="users"       className="text-[10px] py-2">Users</TabsTrigger>
        </TabsList>
        <TabsList className="grid grid-cols-4 mb-3 h-auto shrink-0">
          <TabsTrigger value="proofs"      className="text-[10px] py-2">Proofs</TabsTrigger>
          <TabsTrigger value="broadcast"   className="text-[10px] py-2">Broadcast</TabsTrigger>
          <TabsTrigger value="channels"    className="text-[10px] py-2">Channels</TabsTrigger>
          <TabsTrigger value="codes"       className="text-[10px] py-2">Gift Codes</TabsTrigger>
        </TabsList>

        <div className="flex-1 overflow-y-auto pb-6 hide-scrollbar">
          <TabsContent value="stats"     className="m-0"><AdminStatsTab     adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="settings"  className="m-0"><AdminSettingsTab  adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="payouts"   className="m-0"><AdminWithdrawalsTab adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="tasks"     className="m-0"><AdminTasksTab     adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="users"     className="m-0"><AdminUsersTab     adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="proofs"    className="m-0"><AdminProofsTab    adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="broadcast" className="m-0"><AdminBroadcastTab adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="channels"  className="m-0"><AdminChannelsTab  adminTelegramId={adminTelegramId} /></TabsContent>
          <TabsContent value="codes"     className="m-0"><AdminGiftCodesTab adminTelegramId={adminTelegramId} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

// ── Stats ─────────────────────────────────────────────────────────────────────
function AdminStatsTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [resetting, setResetting] = useState(false);

  const { data: stats, isLoading } = useGetAdminStats(
    { adminTelegramId },
    { query: { enabled: !!adminTelegramId, queryKey: getGetAdminStatsQueryKey({ adminTelegramId }), retry: false } }
  );

  const handleLeaderboardReset = async () => {
    if (!adminTelegramId || resetting) return;
    setResetting(true);
    try {
      const res = await fetch("/api/admin/leaderboard/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "📊 Leaderboard snapshot sent!", description: "Top 30 referrers sent to admin via bot.", duration: 4000 });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally {
      setResetting(false);
    }
  };

  if (isLoading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;

  const items = [
    { label: "Total Users",       value: stats?.totalUsers ?? 0,                                    icon: Users },
    { label: "Ads Watched",       value: stats?.totalAdsWatched ?? 0,                                icon: TrendingUp },
    { label: "Total Earned",      value: `ꘜ${(stats?.totalEarned ?? 0).toFixed(4)}`,                icon: Wallet },
    { label: "Total Withdrawn",   value: `ꘜ${(stats?.totalWithdrawn ?? 0).toFixed(2)}`,             icon: Wallet },
    { label: "Pending Payouts",   value: `ꘜ${(stats?.pendingWithdrawals ?? 0).toFixed(2)}`,         icon: Wallet },
    { label: "Active Tasks",      value: stats?.activeTasks ?? 0,                                    icon: ListTodo },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {items.map((item, i) => (
          <div key={i} className="bg-card p-4 rounded-xl border border-border flex flex-col gap-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <item.icon className="w-4 h-4" />
              <span className="text-xs font-medium">{item.label}</span>
            </div>
            <div className="text-lg font-bold">{item.value}</div>
          </div>
        ))}
      </div>

      {/* Leaderboard Reset */}
      <div className="bg-card p-4 rounded-xl border border-primary/20 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Leaderboard Reset</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Sends the current top 30 referrers as a paginated snapshot to admin via bot.
          Use this before resetting/announcing winners.
        </p>
        <Button
          className="w-full"
          onClick={handleLeaderboardReset}
          disabled={resetting}
        >
          {resetting
            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending snapshot...</>
            : <><Trophy className="w-4 h-4 mr-2" /> Send Leaderboard Snapshot</>
          }
        </Button>
      </div>
    </div>
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────
function AdminSettingsTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { data: settings, isLoading, refetch } = useGetSettings();
  const updateSettings = useUpdateAdminSettings();
  const { toast } = useToast();

  const [form, setForm] = useState({
    earnPerAd: "0",
    referralReward: "0",
    minWithdrawal: "0",
    addTaskUrl: "",
    dailyWatchLimit: "20",
    withdrawalAdsRequired: "15",
    airdropEnded: false,
    airdropChannel: "",
    monetagScript: "",
    extraAdminIds: "",
    paymentChannelId: "",
    channelCheckEnabled: false,
  });

  React.useEffect(() => {
    if (settings) setForm({
      earnPerAd: settings.earnPerAd.toString(),
      referralReward: settings.referralReward.toString(),
      minWithdrawal: settings.minWithdrawal.toString(),
      addTaskUrl: settings.addTaskUrl ?? "",
      dailyWatchLimit: (settings.dailyWatchLimit ?? 20).toString(),
      withdrawalAdsRequired: (settings.withdrawalAdsRequired ?? 15).toString(),
      airdropEnded: settings.airdropEnded ?? false,
      airdropChannel: settings.airdropChannel ?? "",
      monetagScript: settings.monetagScript ?? "",
      extraAdminIds: settings.extraAdminIds ?? "",
      paymentChannelId: (settings as any).paymentChannelId ?? "",
      channelCheckEnabled: (settings as any).channelCheckEnabled ?? false,
    });
  }, [settings]);

  const handleSave = () => {
    updateSettings.mutate(
      {
        data: {
          adminTelegramId,
          earnPerAd: Number(form.earnPerAd),
          referralReward: Number(form.referralReward),
          minWithdrawal: Number(form.minWithdrawal),
          addTaskUrl: form.addTaskUrl,
          dailyWatchLimit: Number(form.dailyWatchLimit),
          withdrawalAdsRequired: Number(form.withdrawalAdsRequired),
          airdropEnded: form.airdropEnded,
          airdropChannel: form.airdropChannel,
          monetagScript: form.monetagScript,
          extraAdminIds: form.extraAdminIds,
          paymentChannelId: form.paymentChannelId,
          channelCheckEnabled: form.channelCheckEnabled,
        } as any,
      },
      {
        onSuccess: () => {
          toast({ title: "✅ Settings Saved", duration: 3000 });
          refetch();
        },
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive", duration: 3000 }),
      }
    );
  };

  if (isLoading) return <Skeleton className="h-80 w-full rounded-xl" />;

  return (
    <div className="space-y-5">
      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Earnings</div>
        {[
          { label: "Earn Per Ad (ꘜ)", key: "earnPerAd" as const, step: "0.0001" },
          { label: "Referral Reward (ꘜ)", key: "referralReward" as const, step: "0.0001" },
          { label: "Min Withdrawal (ꘜ)", key: "minWithdrawal" as const, step: "0.001" },
        ].map(({ label, key, step }) => (
          <div key={key} className="space-y-2">
            <Label>{label}</Label>
            <Input type="number" step={step} value={form[key] as string} onChange={e => setForm({ ...form, [key]: e.target.value })} />
          </div>
        ))}
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Limits</div>
        <div className="space-y-2">
          <Label>Daily Watch Limit</Label>
          <Input type="number" min="1" step="1" value={form.dailyWatchLimit} onChange={e => setForm({ ...form, dailyWatchLimit: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Withdrawal Ads Required (per day)</Label>
          <Input type="number" min="0" step="1" value={form.withdrawalAdsRequired} onChange={e => setForm({ ...form, withdrawalAdsRequired: e.target.value })} />
        </div>
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Channel Join Check</div>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium">Enforce Channel Join</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {form.channelCheckEnabled ? "🟢 ON — verifies membership" : "🔴 OFF — users can skip"}
            </div>
          </div>
          <button type="button" onClick={() => setForm({ ...form, channelCheckEnabled: !form.channelCheckEnabled })} className="text-primary">
            {form.channelCheckEnabled ? <ToggleRight className="w-10 h-10" /> : <ToggleLeft className="w-10 h-10 text-muted-foreground" />}
          </button>
        </div>
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Airdrop Status</div>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium">End Airdrop</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {form.airdropEnded ? "🔴 Airdrop ended — users see ended screen" : "🟢 Airdrop active — mini app is open"}
            </div>
          </div>
          <button type="button" onClick={() => setForm({ ...form, airdropEnded: !form.airdropEnded })} className="text-primary">
            {form.airdropEnded ? <ToggleRight className="w-10 h-10" /> : <ToggleLeft className="w-10 h-10 text-muted-foreground" />}
          </button>
        </div>
        {form.airdropEnded && (
          <div className="space-y-2">
            <Label>Channel Link for Updates</Label>
            <Input type="url" placeholder="https://t.me/your_channel" value={form.airdropChannel} onChange={e => setForm({ ...form, airdropChannel: e.target.value })} />
          </div>
        )}
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Ad Network</div>
        <div className="space-y-2">
          <Label>Monetag Script Tag</Label>
          <Textarea
            placeholder={"<script src='//libtl.com/sdk.js' data-zone='11141895' data-sdk='show_11141895'></script>"}
            value={form.monetagScript}
            onChange={e => setForm({ ...form, monetagScript: e.target.value })}
            className="font-mono text-xs bg-background min-h-[80px]"
          />
        </div>
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Admin Access</div>
        <div className="space-y-2">
          <Label>Extra Admin Telegram IDs</Label>
          <Input placeholder="123456789, 987654321" value={form.extraAdminIds} onChange={e => setForm({ ...form, extraAdminIds: e.target.value })} />
          <p className="text-xs text-muted-foreground">Comma-separated Telegram user IDs of additional admins.</p>
        </div>
      </div>

      <div className="bg-card p-5 rounded-xl border border-border space-y-4">
        <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Tasks</div>
        <div className="space-y-2">
          <Label>Add Task / Promote Link</Label>
          <Input type="url" placeholder="https://t.me/your_channel" value={form.addTaskUrl} onChange={e => setForm({ ...form, addTaskUrl: e.target.value })} />
        </div>
      </div>

      <Button className="w-full" onClick={handleSave} disabled={updateSettings.isPending}>
        {updateSettings.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Save All Settings
      </Button>
    </div>
  );
}

// ── Withdrawals ───────────────────────────────────────────────────────────────
function AdminWithdrawalsTab({ adminTelegramId }: { adminTelegramId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: withdrawals, isLoading } = useGetAdminWithdrawals(
    { adminTelegramId, status: "pending" },
    { query: { enabled: !!adminTelegramId, queryKey: getGetAdminWithdrawalsQueryKey({ adminTelegramId, status: "pending" }) } }
  );

  const approve = useApproveWithdrawal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Approved ✅", duration: 3000 });
        queryClient.invalidateQueries({ queryKey: getGetAdminWithdrawalsQueryKey({ adminTelegramId, status: "pending" }) });
      },
    },
  });
  const reject = useRejectWithdrawal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Rejected", duration: 3000 });
        queryClient.invalidateQueries({ queryKey: getGetAdminWithdrawalsQueryKey({ adminTelegramId, status: "pending" }) });
      },
    },
  });

  if (isLoading) return <Skeleton className="h-32 w-full rounded-xl" />;
  if (!withdrawals?.length) return (
    <div className="text-center py-10 text-muted-foreground border rounded-xl border-dashed">No pending withdrawals</div>
  );

  return (
    <div className="space-y-3">
      {withdrawals.map(w => (
        <div key={w.id} className="bg-card p-4 rounded-xl border border-border">
          <div className="flex justify-between items-start mb-2">
            <div>
              <div className="font-bold font-mono">ꘜ{w.amount.toFixed(4)}</div>
              <div className="text-xs text-primary font-medium">{w.method}</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-medium">{w.user?.username ? `@${w.user.username}` : w.user?.firstName || "User"}</div>
              <div className="text-xs text-muted-foreground">{w.user?.telegramId}</div>
            </div>
          </div>
          <div className="bg-muted p-2 rounded text-xs break-all mb-3 font-mono">{w.destination}</div>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-none"
              onClick={() => approve.mutate({ withdrawalId: w.id, data: { adminTelegramId } })}
              disabled={approve.isPending || reject.isPending}
            >
              <Check className="w-4 h-4 mr-1" /> Approve
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="flex-1"
              onClick={() => reject.mutate({ withdrawalId: w.id, data: { adminTelegramId } })}
              disabled={approve.isPending || reject.isPending}
            >
              <X className="w-4 h-4 mr-1" /> Reject
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Tasks ─────────────────────────────────────────────────────────────────────
type TaskCategory = "telegram" | "whatsapp" | "others";
const TASK_CATEGORIES: { value: TaskCategory; label: string }[] = [
  { value: "telegram", label: "Telegram" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "others", label: "Others" },
];

function AdminTasksTab({ adminTelegramId }: { adminTelegramId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", reward: "0.05", url: "", category: "telegram" as TaskCategory });

  const { data: tasks, isLoading } = useGetTasks(
    { telegramId: adminTelegramId },
    { query: { enabled: !!adminTelegramId, queryKey: getGetTasksQueryKey({ telegramId: adminTelegramId }) } }
  );

  const createTask = useCreateTask({
    mutation: {
      onSuccess: () => {
        toast({ title: "Task created", duration: 3000 });
        setIsOpen(false);
        setForm({ title: "", description: "", reward: "0.05", url: "", category: "telegram" });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ telegramId: adminTelegramId }) });
      },
    },
  });
  const deleteTask = useDeleteTask({
    mutation: {
      onSuccess: () => {
        toast({ title: "Task deleted", duration: 3000 });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ telegramId: adminTelegramId }) });
      },
    },
  });

  return (
    <div className="space-y-4">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button className="w-full"><Plus className="w-4 h-4 mr-2" /> Add Task</Button>
        </DialogTrigger>
        <DialogContent className="max-w-[90%] rounded-xl sm:max-w-md">
          <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            {[
              { label: "Title", key: "title" as const, placeholder: "Join Telegram Channel" },
              { label: "Description", key: "description" as const, placeholder: "Join our official channel" },
              { label: "URL (optional)", key: "url" as const, placeholder: "https://t.me/..." },
            ].map(({ label, key, placeholder }) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Input value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} placeholder={placeholder} />
              </div>
            ))}
            <div className="space-y-2">
              <Label>Reward (ꘜ)</Label>
              <Input type="number" step="0.001" value={form.reward} onChange={e => setForm({ ...form, reward: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <div className="flex gap-2">
                {TASK_CATEGORIES.map(cat => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setForm({ ...form, category: cat.value })}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                      form.category === cat.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground border-border hover:border-primary/40"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => createTask.mutate({ data: { adminTelegramId, title: form.title, description: form.description, reward: Number(form.reward), url: form.url || undefined, isActive: true, category: form.category } as any })}
              disabled={createTask.isPending || !form.title}
            >
              {createTask.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? <Skeleton className="h-24 w-full rounded-xl" /> : (
        <div className="space-y-3">
          {tasks?.map(task => (
            <div key={task.id} className="bg-card p-3 rounded-xl border border-border flex justify-between items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-bold truncate text-sm">{task.title}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="text-xs text-primary font-mono">ꘜ{task.reward.toFixed(4)}</div>
                  <Badge variant="outline" className="text-[9px] h-4 px-1.5 capitalize">
                    {(task as any).category || "telegram"}
                  </Badge>
                </div>
              </div>
              <Button
                variant="destructive"
                size="icon"
                onClick={() => deleteTask.mutate({ taskId: task.id, data: { adminTelegramId } })}
                disabled={deleteTask.isPending}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
          {!tasks?.length && <div className="text-center py-6 text-muted-foreground text-sm">No tasks created yet</div>}
        </div>
      )}
    </div>
  );
}

// ── Task Proof Submissions ────────────────────────────────────────────────────
interface TaskSubmission {
  id: number; userId: number; taskId: number; proofData: string;
  status: string; reviewNote: string | null; createdAt: string;
  user: { telegramId: string; username: string | null; firstName: string | null };
  task: { title: string; reward: number };
}

function AdminProofsTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const fetchSubmissions = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/task-submissions?adminTelegramId=${adminTelegramId}&status=pending`);
      const data = await res.json();
      setSubmissions(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error", description: "Failed to load submissions.", variant: "destructive", duration: 3000 });
    } finally { setIsLoading(false); }
  };

  React.useEffect(() => { if (adminTelegramId) fetchSubmissions(); }, [adminTelegramId]);

  const handleApprove = async (sub: TaskSubmission) => {
    setProcessingId(sub.id);
    try {
      const res = await fetch(`/api/admin/task-submissions/${sub.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Approved!", description: `ꘜ${sub.task.reward.toFixed(4)} credited.`, duration: 3000 });
      setSubmissions(s => s.filter(x => x.id !== sub.id));
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setProcessingId(null); }
  };

  const handleReject = async (sub: TaskSubmission) => {
    setProcessingId(sub.id);
    try {
      const res = await fetch(`/api/admin/task-submissions/${sub.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId, reviewNote: rejectNote }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Rejected", duration: 3000 });
      setSubmissions(s => s.filter(x => x.id !== sub.id));
      setRejectingId(null);
      setRejectNote("");
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setProcessingId(null); }
  };

  return (
    <>
      <Dialog open={!!previewImg} onOpenChange={open => { if (!open) setPreviewImg(null); }}>
        <DialogContent className="max-w-[95%] rounded-2xl p-2">
          {previewImg && <img src={previewImg} alt="Proof" className="w-full rounded-xl max-h-[80vh] object-contain" />}
        </DialogContent>
      </Dialog>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-primary" />
            <h2 className="font-bold">Task Proof Submissions</h2>
          </div>
          <Button variant="outline" size="sm" onClick={fetchSubmissions} disabled={isLoading}>
            {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Refresh"}
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">{[1,2].map(i => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}</div>
        ) : submissions.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground border rounded-xl border-dashed">
            <ClipboardCheck className="w-8 h-8 mx-auto mb-2 opacity-20" />
            No pending submissions
          </div>
        ) : (
          <div className="space-y-4">
            {submissions.map(sub => (
              <div key={sub.id} className="bg-card rounded-xl border border-border p-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-bold text-sm">{sub.task.title}</div>
                    <div className="text-xs text-primary font-mono">+ꘜ{sub.task.reward.toFixed(4)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">{sub.user.firstName || sub.user.username || "User"}</div>
                    <div className="text-xs text-muted-foreground">
                      {sub.user.username ? `@${sub.user.username}` : sub.user.telegramId}
                    </div>
                  </div>
                </div>

                <button
                  className="w-full rounded-xl overflow-hidden border bg-muted flex items-center justify-center h-36"
                  onClick={() => setPreviewImg(sub.proofData)}
                >
                  <img src={sub.proofData} alt="Proof screenshot" className="h-full w-full object-cover" />
                </button>

                {rejectingId === sub.id && (
                  <Input placeholder="Reason for rejection (optional)" value={rejectNote} onChange={e => setRejectNote(e.target.value)} className="bg-background" />
                )}

                {rejectingId === sub.id ? (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => { setRejectingId(null); setRejectNote(""); }}>Cancel</Button>
                    <Button size="sm" variant="destructive" className="flex-1" onClick={() => handleReject(sub)} disabled={processingId === sub.id}>
                      {processingId === sub.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><X className="w-4 h-4 mr-1" /> Confirm</>}
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-none" onClick={() => handleApprove(sub)} disabled={processingId === sub.id}>
                      {processingId === sub.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4 mr-1" /> Approve</>}
                    </Button>
                    <Button size="sm" variant="destructive" className="flex-1" onClick={() => setRejectingId(sub.id)}>
                      <X className="w-4 h-4 mr-1" /> Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ── Users ──────────────────────────────────────────────────────────────────────
interface AdminUser {
  id: number; telegramId: string; username: string | null; firstName: string | null;
  balance: number; totalEarned: number; adsWatched: number; isBanned: boolean;
  withdrawalUnlocked: boolean; createdAt: string;
}

function AdminUsersTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [contactMsg, setContactMsg] = useState("");
  const [balanceDelta, setBalanceDelta] = useState("");
  const [processing, setProcessing] = useState(false);
  const [unlockTelegramId, setUnlockTelegramId] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  const fetchUsers = async (q?: string) => {
    setIsLoading(true);
    try {
      const url = `/api/admin/users?adminTelegramId=${adminTelegramId}${q ? `&search=${encodeURIComponent(q)}` : ""}`;
      const res = await fetch(url);
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error", description: "Failed to load users.", variant: "destructive", duration: 3000 });
    } finally { setIsLoading(false); }
  };

  React.useEffect(() => { if (adminTelegramId) fetchUsers(); }, [adminTelegramId]);

  const apiAction = async (path: string, body: object) => {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminTelegramId, ...body }),
    });
    if (!res.ok) throw new Error((await res.json()).error || "Failed");
    return res.json();
  };

  const handleBan = async (u: AdminUser) => {
    setProcessing(true);
    try {
      await apiAction(`/api/admin/users/${u.id}/${u.isBanned ? "unban" : "ban"}`, {});
      toast({ title: u.isBanned ? "User Unbanned" : "User Banned", duration: 3000 });
      setUsers(us => us.map(x => x.id === u.id ? { ...x, isBanned: !x.isBanned } : x));
      if (selectedUser?.id === u.id) setSelectedUser(prev => prev ? { ...prev, isBanned: !prev.isBanned } : null);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setProcessing(false); }
  };

  const handleBalance = async (u: AdminUser) => {
    if (!balanceDelta) return;
    setProcessing(true);
    try {
      const result = await apiAction(`/api/admin/users/${u.id}/balance`, { amount: parseFloat(balanceDelta) });
      toast({ title: "Balance Updated", description: `New balance: ꘜ${result.newBalance.toFixed(4)}`, duration: 3000 });
      setBalanceDelta("");
      setUsers(us => us.map(x => x.id === u.id ? { ...x, balance: result.newBalance } : x));
      if (selectedUser?.id === u.id) setSelectedUser(prev => prev ? { ...prev, balance: result.newBalance } : null);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setProcessing(false); }
  };

  const handleContact = async (u: AdminUser) => {
    if (!contactMsg.trim()) return;
    setProcessing(true);
    try {
      await apiAction(`/api/admin/users/${u.id}/contact`, { message: contactMsg });
      toast({ title: "Message Sent ✅", duration: 3000 });
      setContactMsg("");
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setProcessing(false); }
  };

  const handleUnlockWithdrawal = async () => {
    if (!unlockTelegramId.trim()) return;
    setUnlocking(true);
    try {
      const res = await fetch("/api/admin/users/unlock-withdrawal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId, telegramId: unlockTelegramId.trim() }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "✅ Withdrawal Unlocked", duration: 3000 });
      setUnlockTelegramId("");
      fetchUsers();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setUnlocking(false); }
  };

  if (selectedUser) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedUser(null)} className="gap-1">
          <ChevronLeft className="w-4 h-4" /> Back
        </Button>

        <div className="bg-card p-4 rounded-xl border border-border">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <UserCircle className="w-7 h-7 text-primary" />
            </div>
            <div>
              <div className="font-bold">{selectedUser.firstName || selectedUser.username || "User"}</div>
              <div className="text-xs text-muted-foreground">{selectedUser.username ? `@${selectedUser.username}` : selectedUser.telegramId}</div>
            </div>
            <div className="ml-auto flex gap-1">
              {selectedUser.isBanned && <Badge variant="destructive">Banned</Badge>}
              {selectedUser.withdrawalUnlocked && <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Unlocked</Badge>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-background rounded-lg p-3 text-center border">
              <div className="text-xs text-muted-foreground mb-1">Balance</div>
              <div className="font-mono font-bold text-sm">ꘜ{selectedUser.balance.toFixed(4)}</div>
            </div>
            <div className="bg-background rounded-lg p-3 text-center border">
              <div className="text-xs text-muted-foreground mb-1">Total Earned</div>
              <div className="font-mono font-bold text-sm">ꘜ{selectedUser.totalEarned.toFixed(4)}</div>
            </div>
            <div className="bg-background rounded-lg p-3 text-center border">
              <div className="text-xs text-muted-foreground mb-1">Ads</div>
              <div className="font-mono font-bold text-sm">{selectedUser.adsWatched}</div>
            </div>
          </div>
        </div>

        <div className="bg-card p-4 rounded-xl border border-border space-y-3">
          <div className="font-semibold text-sm">Adjust Balance</div>
          <div className="flex gap-2">
            <Input placeholder="e.g. +0.01 or -0.5" value={balanceDelta} onChange={e => setBalanceDelta(e.target.value)} className="bg-background font-mono" />
            <Button onClick={() => handleBalance(selectedUser)} disabled={processing || !balanceDelta} size="sm">
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <DollarSign className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        <div className="bg-card p-4 rounded-xl border border-border space-y-3">
          <div className="font-semibold text-sm">Send Message</div>
          <Textarea placeholder="Message to send via Telegram..." value={contactMsg} onChange={e => setContactMsg(e.target.value)} className="bg-background text-sm min-h-[80px]" />
          <Button onClick={() => handleContact(selectedUser)} disabled={processing || !contactMsg.trim()} size="sm" className="w-full">
            {processing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <MessageSquare className="w-4 h-4 mr-2" />}
            Send via Telegram
          </Button>
        </div>

        <Button
          variant={selectedUser.isBanned ? "outline" : "destructive"}
          className="w-full"
          onClick={() => handleBan(selectedUser)}
          disabled={processing}
        >
          {selectedUser.isBanned ? <><CircleCheck className="w-4 h-4 mr-2" /> Unban User</> : <><Ban className="w-4 h-4 mr-2" /> Ban User</>}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-card p-4 rounded-xl border border-primary/20 space-y-3">
        <div className="flex items-center gap-2">
          <Unlock className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Skip Withdrawal Requirements</span>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Telegram User ID" value={unlockTelegramId} onChange={e => setUnlockTelegramId(e.target.value)} className="bg-background font-mono" />
          <Button onClick={handleUnlockWithdrawal} disabled={unlocking || !unlockTelegramId.trim()} size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white">
            {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by ID, username..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === "Enter" && fetchUsers(search)}
            className="pl-9 bg-background"
          />
        </div>
        <Button onClick={() => fetchUsers(search)} disabled={isLoading} size="sm">
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
      ) : users.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-xl border-dashed">No users found</div>
      ) : (
        <div className="space-y-2">
          {users.map(u => (
            <button
              key={u.id}
              className="w-full text-left bg-card p-3 rounded-xl border border-border flex items-center gap-3 hover:border-primary/30 transition-colors"
              onClick={() => setSelectedUser(u)}
            >
              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <UserCircle className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">
                  {u.firstName || u.username || u.telegramId}
                  {u.isBanned && <span className="ml-2 text-xs text-destructive">(banned)</span>}
                  {u.withdrawalUnlocked && <span className="ml-2 text-xs text-emerald-500">(unlocked)</span>}
                </div>
                <div className="text-xs text-muted-foreground">ꘜ{u.balance.toFixed(4)} • {u.adsWatched} ads</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Broadcast ─────────────────────────────────────────────────────────────────
interface BroadcastJob { id: string; total: number; sent: number; failed: number; status: "running" | "done"; }
type ButtonType = "none" | "webapp" | "custom";
type BroadcastTarget = "users" | "channel";

function AdminBroadcastTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [buttonType, setButtonType] = useState<ButtonType>("none");
  const [customBtnText, setCustomBtnText] = useState("");
  const [customBtnUrl, setCustomBtnUrl] = useState("");
  const [target, setTarget] = useState<BroadcastTarget>("users");
  const [channelId, setChannelId] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [job, setJob] = useState<BroadcastJob | null>(null);
  const intervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const clearPoll = () => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  };

  const pollStatus = (jobId: string) => {
    intervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/admin/broadcast/${jobId}/status?adminTelegramId=${adminTelegramId}`);
        if (!res.ok) { clearPoll(); return; }
        const data: BroadcastJob = await res.json();
        setJob(data);
        if (data.status === "done") { clearPoll(); setIsSending(false); }
      } catch { clearPoll(); setIsSending(false); }
    }, 1000);
  };

  const handleSend = async () => {
    if (!message.trim() || isSending) return;
    setIsSending(true);
    setJob(null);
    try {
      const body: Record<string, any> = { adminTelegramId, message: message.trim() };
      if (photoUrl.trim()) body.photoUrl = photoUrl.trim();
      if (buttonType === "webapp") body.webAppButton = true;
      if (buttonType === "custom" && customBtnText.trim() && customBtnUrl.trim()) {
        body.customButtonText = customBtnText.trim();
        body.customButtonUrl = customBtnUrl.trim();
      }
      if (target === "channel" && channelId.trim()) body.channelId = channelId.trim();

      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start broadcast");
      setJob({ id: data.jobId, total: 0, sent: 0, failed: 0, status: "running" });
      pollStatus(data.jobId);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
      setIsSending(false);
    }
  };

  React.useEffect(() => () => clearPoll(), []);

  const progress = job && job.total > 0 ? Math.round(((job.sent + job.failed) / job.total) * 100) : 0;
  const canSend = message.trim() && (target === "users" || (target === "channel" && channelId.trim()));

  return (
    <div className="space-y-4">
      {/* Message */}
      <div className="bg-card p-4 rounded-xl border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Message</span>
        </div>
        <Textarea
          placeholder="Write your message (HTML supported: <b>, <i>, <code>, <a href=...>)..."
          value={message}
          onChange={e => setMessage(e.target.value)}
          className="bg-background min-h-[100px] text-sm"
          disabled={isSending}
        />
      </div>

      {/* Photo URL */}
      <div className="bg-card p-4 rounded-xl border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Image className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Photo (optional)</span>
        </div>
        <Input
          placeholder="https://example.com/image.jpg"
          value={photoUrl}
          onChange={e => setPhotoUrl(e.target.value)}
          className="bg-background text-sm"
          disabled={isSending}
        />
        <p className="text-xs text-muted-foreground">Attach an image URL to send with the message.</p>
      </div>

      {/* Button */}
      <div className="bg-card p-4 rounded-xl border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Button (optional)</span>
        </div>
        <div className="flex gap-2">
          {(["none", "webapp", "custom"] as ButtonType[]).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setButtonType(t)}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors capitalize",
                buttonType === t ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border"
              )}
            >
              {t === "webapp" ? "Open App" : t}
            </button>
          ))}
        </div>
        {buttonType === "custom" && (
          <div className="space-y-2">
            <Input placeholder="Button text" value={customBtnText} onChange={e => setCustomBtnText(e.target.value)} className="bg-background text-sm" />
            <Input placeholder="https://t.me/your_channel" value={customBtnUrl} onChange={e => setCustomBtnUrl(e.target.value)} className="bg-background text-sm" />
          </div>
        )}
        {buttonType === "webapp" && (
          <p className="text-xs text-muted-foreground">Adds a «ꘜ Ton Famer» webapp button.</p>
        )}
      </div>

      {/* Target */}
      <div className="bg-card p-4 rounded-xl border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Target</span>
        </div>
        <div className="flex gap-2">
          {(["users", "channel"] as BroadcastTarget[]).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTarget(t)}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors capitalize",
                target === t ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border"
              )}
            >
              {t === "users" ? "All Users" : "Channel"}
            </button>
          ))}
        </div>
        {target === "channel" && (
          <Input
            placeholder="@your_channel or -100123456789"
            value={channelId}
            onChange={e => setChannelId(e.target.value)}
            className="bg-background text-sm font-mono"
          />
        )}
      </div>

      <Button onClick={handleSend} disabled={isSending || !canSend} className="w-full">
        {isSending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</> : <><Radio className="w-4 h-4 mr-2" /> {target === "channel" ? "Send to Channel" : "Send to All Users"}</>}
      </Button>

      {job && (
        <div className="bg-card p-4 rounded-xl border border-border space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="font-semibold">{job.status === "done" ? "Broadcast Complete" : "Sending..."}</span>
            <span className="font-mono text-muted-foreground">{progress}%</span>
          </div>
          <div className="h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-300", job.status === "done" ? "bg-emerald-500" : "bg-primary")}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Total: <strong className="text-foreground">{job.total}</strong></span>
            <span className="text-emerald-500">Sent: <strong>{job.sent}</strong></span>
            <span className="text-destructive">Failed: <strong>{job.failed}</strong></span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Required Channels ─────────────────────────────────────────────────────────
interface RequiredChannel { id: number; channelId: string; title: string; url: string; checkMembership: boolean; }

function AdminChannelsTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [channels, setChannels] = React.useState<RequiredChannel[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const [form, setForm] = React.useState({ channelId: "", title: "", url: "", checkMembership: false });
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<number | null>(null);
  const [togglingId, setTogglingId] = React.useState<number | null>(null);

  const fetchChannels = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/channels");
      const data = await res.json();
      setChannels(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error", description: "Failed to load channels.", variant: "destructive", duration: 3000 });
    } finally { setIsLoading(false); }
  };

  React.useEffect(() => { fetchChannels(); }, []);

  const handleAdd = async () => {
    if (!form.channelId.trim() || !form.title.trim() || !form.url.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId, ...form }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const ch: RequiredChannel = await res.json();
      setChannels(prev => [...prev, ch]);
      setForm({ channelId: "", title: "", url: "", checkMembership: false });
      setIsOpen(false);
      toast({ title: "Channel added ✅", duration: 3000 });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setSaving(false); }
  };

  const handleToggleCheck = async (ch: RequiredChannel) => {
    setTogglingId(ch.id);
    try {
      const res = await fetch(`/api/admin/channels/${ch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId, checkMembership: !ch.checkMembership }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const updated: RequiredChannel = await res.json();
      setChannels(prev => prev.map(c => c.id === ch.id ? updated : c));
      toast({ title: updated.checkMembership ? "Check enabled ✅" : "Check disabled", duration: 3000 });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setTogglingId(null); }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/channels/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setChannels(prev => prev.filter(c => c.id !== id));
      toast({ title: "Channel removed", duration: 3000 });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setDeletingId(null); }
  };

  return (
    <div className="space-y-4">
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-sm text-muted-foreground space-y-1">
        <p><strong className="text-foreground">Check ON</strong> — bot verifies membership (bot must be admin in channel).</p>
        <p><strong className="text-foreground">Check OFF</strong> — shown as link only, no verification.</p>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button className="w-full"><Plus className="w-4 h-4 mr-2" /> Add Channel</Button>
        </DialogTrigger>
        <DialogContent className="max-w-[90%] rounded-xl sm:max-w-md">
          <DialogHeader><DialogTitle>Add Required Channel</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            {[
              { label: "Channel ID (e.g. @mychannel)", key: "channelId" as const, placeholder: "@mychannel" },
              { label: "Display Name", key: "title" as const, placeholder: "Official Channel" },
              { label: "URL", key: "url" as const, placeholder: "https://t.me/mychannel" },
            ].map(({ label, key, placeholder }) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Input value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} placeholder={placeholder} />
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Label>Check Membership</Label>
              <button type="button" onClick={() => setForm({ ...form, checkMembership: !form.checkMembership })} className="text-primary">
                {form.checkMembership ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8 text-muted-foreground" />}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleAdd} disabled={saving || !form.channelId || !form.title || !form.url}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Add Channel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-3">{[1,2].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : channels.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-xl border-dashed">No channels added yet</div>
      ) : (
        <div className="space-y-3">
          {channels.map(ch => (
            <div key={ch.id} className="bg-card p-4 rounded-xl border border-border">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="font-bold text-sm">{ch.title}</div>
                  <div className="text-xs text-muted-foreground font-mono">{ch.channelId}</div>
                </div>
                <Badge className={cn("text-xs", ch.checkMembership ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-muted text-muted-foreground")}>
                  {ch.checkMembership ? "Check ON" : "Check OFF"}
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handleToggleCheck(ch)} disabled={togglingId === ch.id}>
                  {togglingId === ch.id ? <Loader2 className="w-3 h-3 animate-spin" /> : (ch.checkMembership ? <ToggleRight className="w-3.5 h-3.5 mr-1" /> : <ToggleLeft className="w-3.5 h-3.5 mr-1" />)}
                  Toggle Check
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleDelete(ch.id)} disabled={deletingId === ch.id}>
                  {deletingId === ch.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Gift Codes ────────────────────────────────────────────────────────────────
interface GiftCode {
  id: number; code: string; amount: number; maxUses: number; usesCount: number; isActive: boolean; createdAt: string;
}

function AdminGiftCodesTab({ adminTelegramId }: { adminTelegramId: string }) {
  const { toast } = useToast();
  const [codes, setCodes] = useState<GiftCode[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ code: "", amount: "0.01", maxUses: "1" });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchCodes = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/gift-codes?adminTelegramId=${adminTelegramId}`);
      const data = await res.json();
      setCodes(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error", description: "Failed to load gift codes.", variant: "destructive", duration: 3000 });
    } finally { setIsLoading(false); }
  };

  React.useEffect(() => { if (adminTelegramId) fetchCodes(); }, [adminTelegramId]);

  const handleCreate = async () => {
    if (!form.code.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/gift-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId, code: form.code.trim(), amount: parseFloat(form.amount), maxUses: parseInt(form.maxUses) }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Gift code created ✅", duration: 3000 });
      setForm({ code: "", amount: "0.01", maxUses: "1" });
      setIsOpen(false);
      fetchCodes();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/gift-codes/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminTelegramId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setCodes(c => c.filter(x => x.id !== id));
      toast({ title: "Code deactivated", duration: 3000 });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive", duration: 3000 });
    } finally { setDeletingId(null); }
  };

  return (
    <div className="space-y-4">
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-sm text-muted-foreground">
        <p>Create gift codes that users can redeem (after watching an ad) for bonus earnings.</p>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button className="w-full"><Plus className="w-4 h-4 mr-2" /> Create Gift Code</Button>
        </DialogTrigger>
        <DialogContent className="max-w-[90%] rounded-xl sm:max-w-md">
          <DialogHeader><DialogTitle>New Gift Code</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Code</Label>
              <Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="FARM2024" className="font-mono uppercase" />
            </div>
            <div className="space-y-2">
              <Label>Amount (ꘜ)</Label>
              <Input type="number" step="0.001" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Max Uses</Label>
              <Input type="number" min="1" value={form.maxUses} onChange={e => setForm({ ...form, maxUses: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleCreate} disabled={saving || !form.code.trim()}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : codes.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-xl border-dashed">
          <Gift className="w-8 h-8 mx-auto mb-2 opacity-20" />
          No gift codes yet
        </div>
      ) : (
        <div className="space-y-3">
          {codes.map(c => (
            <div key={c.id} className={cn("bg-card p-4 rounded-xl border", c.isActive ? "border-border" : "border-dashed opacity-50")}>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="font-mono font-bold text-primary">{c.code}</div>
                  <div className="text-xs text-muted-foreground">ꘜ{c.amount.toFixed(4)} per use</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold">{c.usesCount}/{c.maxUses} used</div>
                  <div className={cn("text-xs font-medium", c.isActive ? "text-emerald-500" : "text-muted-foreground")}>
                    {c.isActive ? "Active" : "Deactivated"}
                  </div>
                </div>
              </div>
              <div className="h-1.5 bg-secondary rounded-full overflow-hidden mb-2">
                <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (c.usesCount / c.maxUses) * 100)}%` }} />
              </div>
              {c.isActive && (
                <Button size="sm" variant="destructive" className="w-full" onClick={() => handleDelete(c.id)} disabled={deletingId === c.id}>
                  {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
                  Deactivate
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
