import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Plus, Clock, Play, Pause, Square, MoreHorizontal, Trash2 } from "lucide-react";
import type { TimeEntry, CaseWithClient, InsertTimeEntry } from "@shared/schema";
import { format } from "date-fns";

interface ActiveTimer {
  caseId: string;
  caseName: string;
  description: string;
  startTime: number;
  isPaused: boolean;
  pausedAt?: number;
  totalPausedTime: number;
}

export default function TimeTrackingPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeTimers, setActiveTimers] = useState<ActiveTimer[]>([]);
  const [timerTick, setTimerTick] = useState(0);
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [timerDescription, setTimerDescription] = useState("");

  const { data: timeEntries, isLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries"],
  });

  const { data: cases } = useQuery<CaseWithClient[]>({
    queryKey: ["/api/cases"],
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertTimeEntry) => apiRequest("POST", "/api/time-entries", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      setIsDialogOpen(false);
      toast({ title: "Time entry created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create time entry", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/time-entries/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      toast({ title: "Time entry deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete time entry", variant: "destructive" });
    },
  });

  useEffect(() => {
    const hasRunningTimer = activeTimers.some((t) => !t.isPaused);
    if (!hasRunningTimer) return;

    const interval = setInterval(() => {
      setTimerTick((t) => t + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeTimers]);

  const formatElapsedTime = useCallback((timer: ActiveTimer) => {
    let elapsed: number;
    if (timer.isPaused && timer.pausedAt) {
      elapsed = timer.pausedAt - timer.startTime - timer.totalPausedTime;
    } else {
      elapsed = Date.now() - timer.startTime - timer.totalPausedTime;
    }
    const seconds = Math.floor(elapsed / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, [timerTick]);

  const startTimer = () => {
    if (!selectedCaseId || !timerDescription.trim()) {
      toast({ title: "Please select a case and enter a description", variant: "destructive" });
      return;
    }
    const selectedCase = cases?.find((c) => c.id === selectedCaseId);
    if (!selectedCase) return;

    setActiveTimers((prev) => [
      ...prev,
      {
        caseId: selectedCaseId,
        caseName: selectedCase.title,
        description: timerDescription,
        startTime: Date.now(),
        isPaused: false,
        totalPausedTime: 0,
      },
    ]);
    setSelectedCaseId("");
    setTimerDescription("");
    toast({ title: "Timer started" });
  };

  const pauseTimer = (index: number) => {
    setActiveTimers((prev) =>
      prev.map((t, i) =>
        i === index ? { ...t, isPaused: true, pausedAt: Date.now() } : t
      )
    );
  };

  const resumeTimer = (index: number) => {
    setActiveTimers((prev) =>
      prev.map((t, i) => {
        if (i !== index) return t;
        const pauseDuration = t.pausedAt ? Date.now() - t.pausedAt : 0;
        return {
          ...t,
          isPaused: false,
          pausedAt: undefined,
          totalPausedTime: t.totalPausedTime + pauseDuration,
        };
      })
    );
  };

  const stopTimer = (index: number) => {
    const timer = activeTimers[index];
    let elapsed: number;
    if (timer.isPaused && timer.pausedAt) {
      elapsed = timer.pausedAt - timer.startTime - timer.totalPausedTime;
    } else {
      elapsed = Date.now() - timer.startTime - timer.totalPausedTime;
    }
    const hours = (elapsed / 1000 / 3600).toFixed(2);

    createMutation.mutate({
      caseId: timer.caseId,
      description: timer.description,
      hours,
      hourlyRate: "150.00",
      date: new Date().toISOString(),
    });

    setActiveTimers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleManualSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data: InsertTimeEntry = {
      caseId: formData.get("caseId") as string,
      description: formData.get("description") as string,
      hours: formData.get("hours") as string,
      hourlyRate: "150.00",
      date: new Date(formData.get("date") as string).toISOString(),
    };
    createMutation.mutate(data);
  };

  const todayHours = timeEntries
    ?.filter((e) => {
      const entryDate = new Date(e.date);
      const today = new Date();
      return entryDate.toDateString() === today.toDateString();
    })
    .reduce((sum, e) => sum + parseFloat(e.hours || "0"), 0) || 0;

  const weekHours = timeEntries
    ?.filter((e) => {
      const entryDate = new Date(e.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return entryDate >= weekAgo;
    })
    .reduce((sum, e) => sum + parseFloat(e.hours || "0"), 0) || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Time Tracking</h1>
          <p className="text-muted-foreground">Track billable hours for your cases</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-time">
              <Plus className="h-4 w-4 mr-2" />
              Add Entry
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Time Entry</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="caseId">Case *</Label>
                <Select name="caseId" required>
                  <SelectTrigger data-testid="select-time-case">
                    <SelectValue placeholder="Select a case" />
                  </SelectTrigger>
                  <SelectContent>
                    {cases?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.title} - {c.client?.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  name="description"
                  required
                  placeholder="What did you work on?"
                  data-testid="input-time-description"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="hours">Hours *</Label>
                  <Input
                    id="hours"
                    name="hours"
                    type="number"
                    step="0.25"
                    min="0.25"
                    required
                    placeholder="1.5"
                    data-testid="input-time-hours"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date">Date *</Label>
                  <Input
                    id="date"
                    name="date"
                    type="date"
                    required
                    defaultValue={new Date().toISOString().split("T")[0]}
                    data-testid="input-time-date"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-save-time">
                  {createMutation.isPending ? "Saving..." : "Save Entry"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card data-testid="card-today-hours">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Today</p>
                <p className="text-2xl font-bold">{todayHours.toFixed(1)}h</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-week-hours">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">This Week</p>
                <p className="text-2xl font-bold">{weekHours.toFixed(1)}h</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-active-timers">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Timers</p>
                <p className="text-2xl font-bold">{activeTimers.length}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Play className="h-5 w-5 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {activeTimers.length > 0 && (
        <Card data-testid="card-running-timers">
          <CardHeader>
            <CardTitle className="text-lg">Running Timers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {activeTimers.map((timer, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                  data-testid={`active-timer-${index}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{timer.caseName}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {timer.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-lg font-semibold">
                      {formatElapsedTime(timer)}
                    </span>
                    {timer.isPaused ? (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => resumeTimer(index)}
                        data-testid={`button-resume-${index}`}
                      >
                        <Play className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => pauseTimer(index)}
                        data-testid={`button-pause-${index}`}
                      >
                        <Pause className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="default"
                      size="icon"
                      onClick={() => stopTimer(index)}
                      data-testid={`button-stop-${index}`}
                    >
                      <Square className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-lg">Start New Timer</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Select value={selectedCaseId} onValueChange={setSelectedCaseId}>
              <SelectTrigger data-testid="select-timer-case">
                <SelectValue placeholder="Select a case" />
              </SelectTrigger>
              <SelectContent>
                {cases?.filter((c) => c.status === "active").map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={timerDescription}
              onChange={(e) => setTimerDescription(e.target.value)}
              placeholder="What are you working on?"
              data-testid="input-timer-description"
            />
            <Button onClick={startTimer} data-testid="button-start-timer">
              <Play className="h-4 w-4 mr-2" />
              Start Timer
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Time Entries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : timeEntries?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Clock className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p>No time entries yet</p>
              <p className="text-sm">Start tracking time on your cases</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {timeEntries?.slice(0, 20).map((entry) => (
                  <TableRow key={entry.id} data-testid={`time-row-${entry.id}`}>
                    <TableCell className="font-medium max-w-xs truncate">
                      {entry.description}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(entry.date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{entry.hours}h</Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      ${(parseFloat(entry.hours || "0") * parseFloat(entry.hourlyRate || "0")).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => deleteMutation.mutate(entry.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
