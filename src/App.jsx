import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { AppShell, Toast } from "./components/AppShell";
import AccountPanel from "./components/AccountPanel";
import CloudConflictDialog from "./components/CloudConflictDialog";
import Onboarding from "./components/Onboarding";
import Welcome from "./components/Welcome";
import { dateKey, getTaskDeadline, getTaskReminderTime, initialData, isDateKey, mergeSavedData, normalizeTask, readSavedData } from "./data";
import { supabase, supabaseConfigError } from "./lib/supabase";
import { getFocusTimerStorageKey } from "./lib/focusTimerState";
import {
  chooseVerifiedAccountStart,
  clearAccountLocalData,
  readAccountLocalData,
  readLegacyLocalData,
  writeAccountLocalData,
  writeLegacyLocalData,
} from "./lib/localData";
import { AccountSessionGuard, enqueueAccountSnapshot } from "./lib/accountSession";

const AnalyticsScreen = lazy(() => import("./screens/Analytics"));
const Coach = lazy(() => import("./screens/Coach"));
const Dashboard = lazy(() => import("./screens/Dashboard"));
const Distractions = lazy(() => import("./screens/Distractions"));
const FocusPage = lazy(() => import("./screens/FocusPage"));
const Planner = lazy(() => import("./screens/Planner"));
const Rewards = lazy(() => import("./screens/Rewards"));
const Settings = lazy(() => import("./screens/Settings"));

async function saveCloudSnapshot(guard, token, snapshot) {
  const result = await guard.execute(token, async (signal) => {
    const { error } = await supabase
      .from("focus_flow_data")
      .upsert({ user_id: token.userId, data: snapshot, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      .abortSignal(signal);
    if (error) throw error;
  });
  return result.current;
}

function enqueueCloudSnapshot(queueRef, guard, token, snapshot, validate = () => true) {
  return enqueueAccountSnapshot(
    queueRef.current,
    guard,
    token,
    snapshot,
    (value, signal) => saveCloudSnapshot(guard, { ...token, signal }, value),
    validate,
  );
}

export default function App() {
  const [initialState] = useState(readSavedData);
  const [data, setData] = useState(initialState);
  const [stage, setStage] = useState(initialState.hasOnboarded ? "app" : "welcome");
  const [page, setPage] = useState("home");
  const [toast, setToast] = useState("");
  const [account, setAccount] = useState(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState(supabase ? "loading" : "local");
  const [cloudError, setCloudError] = useState("");
  const [cloudConflict, setCloudConflict] = useState(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [cleanupRecoveryUserId, setCleanupRecoveryUserId] = useState(null);
  const [focusTask, setFocusTask] = useState(null);
  const dataRef = useRef(data);
  const accountIdRef = useRef(null);
  const dataOwnerRef = useRef("anonymous");
  const cloudReadyRef = useRef(false);
  const cloudConflictRef = useRef(null);
  const sessionGuardRef = useRef(new AccountSessionGuard());
  const cloudWriteQueueRef = useRef(new Map());
  const connectionRef = useRef(null);
  const authStateSequenceRef = useRef(0);
  const cleanupRecoveryUserIdRef = useRef(null);
  const reminderNotifiedRef = useRef(new Set());
  const toastTimeout = useRef(0);
  dataRef.current = data;

  useEffect(() => {
    if (dataRef.current !== data) return;
    const owner = dataOwnerRef.current;
    if (owner === "anonymous") {
      writeLegacyLocalData(data);
    } else if (
      owner
      && owner.kind === "account"
      && cloudReadyRef.current
      && sessionGuardRef.current.userId === owner.userId
    ) {
      writeAccountLocalData(owner.userId, data);
    }
  }, [data, cloudReady]);

  useEffect(() => {
    if (stage !== "app") return undefined;
    const target = document.querySelector(".gsap-entrance");
    if (!target) return undefined;
    const context = gsap.context(() => {
      gsap.fromTo(target, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.65, ease: "power2.out", stagger: 0.07 });
    }, target);
    return () => context.revert();
  }, [stage, page]);

  useEffect(() => () => window.clearTimeout(toastTimeout.current), []);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimeout.current);
    toastTimeout.current = window.setTimeout(() => setToast(""), 3000);
  }, []);

  useEffect(() => {
    const owner = account?.id || "anonymous";
    const checkReminders = () => {
      const now = new Date();
      for (const task of dataRef.current.tasks) {
        if (!task.reminderEnabled || task.completed || !task.dueTime) continue;
        const deadline = getTaskDeadline(task);
        const reminderTime = getTaskReminderTime(task);
        if (!deadline || !reminderTime) continue;
        const marker = `focus-flow-reminder:${encodeURIComponent(owner)}:${task.id}:${task.dueDate}:${task.dueTime}:${task.reminderMinutesBefore}`;
        if (reminderNotifiedRef.current.has(marker)) continue;
        try {
          if (window.localStorage.getItem(marker) === "1") {
            reminderNotifiedRef.current.add(marker);
            continue;
          }
        } catch (error) {
          console.error("Could not check saved task reminder state.", error);
        }
        if (deadline.getTime() <= now.getTime()) {
          reminderNotifiedRef.current.add(marker);
          try {
            window.localStorage.setItem(marker, "1");
          } catch (error) {
            console.error("Could not save an expired task reminder state.", error);
          }
          continue;
        }
        if (reminderTime.getTime() > now.getTime()) continue;
        reminderNotifiedRef.current.add(marker);
        try {
          window.localStorage.setItem(marker, "1");
        } catch (error) {
          console.error("Could not save task reminder state.", error);
        }
        const reminderMessage = `Reminder: “${task.title}” is due ${Math.ceil((deadline.getTime() - now.getTime()) / 60000)} minutes from now.`;
        notify(reminderMessage);
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Focus Flow · Task reminder", { body: reminderMessage });
          } catch (error) {
            console.error("Could not show the task reminder notification.", error);
          }
        }
      }
    };
    checkReminders();
    const interval = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(interval);
  }, [account?.id, notify]);

  const showAnonymousData = useCallback((status = "signed-out", error = "") => {
    sessionGuardRef.current.invalidate();
    accountIdRef.current = null;
    connectionRef.current = null;
    dataOwnerRef.current = "anonymous";
    cloudReadyRef.current = false;
    cloudConflictRef.current = null;
    const anonymousData = readLegacyLocalData(initialData);
    dataRef.current = anonymousData;
    setData(anonymousData);
    setAccount(null);
    setCloudReady(false);
    setCloudConflict(null);
    setConflictBusy(false);
    setCloudError(error);
    setCloudStatus(status);
  }, []);

  const connectAccount = useCallback(async (user) => {
    if (!supabase || !user?.id) return;
    if (connectionRef.current?.userId === user.id) return connectionRef.current.promise;

    const operation = async () => {
      const guard = sessionGuardRef.current;
      guard.transition(user.id);
      const token = guard.capture(user.id);
      accountIdRef.current = user.id;
      dataOwnerRef.current = null;
      cloudReadyRef.current = false;
      cloudConflictRef.current = null;
      setAccount(user);
      setCloudReady(false);
      setCloudConflict(null);
      setConflictBusy(false);
      setCloudStatus("loading");
      setCloudError("");
      const isolatedData = initialData();
      dataRef.current = isolatedData;
      setData(isolatedData);
      setPage("home");
      setStage("welcome");

      try {
        const lookup = await guard.execute(token, async (signal) => {
          const { data: row, error } = await supabase
            .from("focus_flow_data")
            .select("data")
            .eq("user_id", user.id)
            .maybeSingle()
            .abortSignal(signal);
          if (error) throw error;
          return row;
        });
        if (!lookup.current || !guard.isCurrent(token)) return;
        const accountLocal = readAccountLocalData(user.id, initialData);
        if (lookup.value) {
          const conflict = {
            userId: user.id,
            generation: token.generation,
            cloudData: mergeSavedData(lookup.value.data),
            localData: accountLocal ? mergeSavedData(accountLocal) : null,
          };
          cloudConflictRef.current = conflict;
          setCloudConflict(conflict);
          setCloudStatus("conflict");
          return;
        }

        const accountData = chooseVerifiedAccountStart(
          accountLocal ? mergeSavedData(accountLocal) : null,
          initialData,
        );
        if (!guard.isCurrent(token)) return;
        dataOwnerRef.current = { kind: "account", userId: user.id };
        dataRef.current = accountData;
        setData(accountData);
        setStage(accountData.hasOnboarded ? "app" : "welcome");
        writeAccountLocalData(user.id, accountData);
        const saved = await enqueueCloudSnapshot(
          cloudWriteQueueRef,
          guard,
          token,
          accountData,
          () => dataOwnerRef.current?.userId === user.id && dataRef.current === accountData,
        );
        if (!saved || !guard.isCurrent(token)) return;
        cloudReadyRef.current = true;
        setCloudReady(true);
        setCloudStatus("synced");
      } catch (error) {
        if (!guard.isCurrent(token)) return;
        console.error("Could not connect the Focus Flow account.", error);
        setCloudError(error.message || "Could not load your account data.");
        setCloudStatus("error");
      } finally {
        guard.cancel(token);
      }
    };

    const promise = operation();
    connectionRef.current = { userId: user.id, promise };
    try {
      await promise;
    } finally {
      if (connectionRef.current?.promise === promise) connectionRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setCloudStatus("local");
      return undefined;
    }
    let active = true;
    const initialAuthSequence = authStateSequenceRef.current;
    supabase.auth.getSession().then(({ data: sessionData, error }) => {
      if (!active) return;
      if (authStateSequenceRef.current !== initialAuthSequence) return;
      if (error) {
        console.error("Could not restore the Supabase session.", error);
        setCloudError(error.message);
        setCloudStatus("error");
        return;
      }
      if (sessionData.session?.user) void connectAccount(sessionData.session.user);
      else setCloudStatus("signed-out");
    }).catch((error) => {
      if (!active) return;
      console.error("Could not restore the Supabase session.", error);
      setCloudError(error.message || "Could not restore your sign-in.");
      setCloudStatus("error");
    });
    const { data: authData } = supabase.auth.onAuthStateChange((event, session) => {
      authStateSequenceRef.current += 1;
      if (event === "SIGNED_OUT") {
        showAnonymousData();
      } else if (session?.user && accountIdRef.current !== session.user.id) {
        void connectAccount(session.user);
      }
    });
    return () => {
      active = false;
      authData.subscription.unsubscribe();
    };
  }, [connectAccount, showAnonymousData]);

  useEffect(() => {
    if (!supabase || !account || !cloudReady) return undefined;
    const guard = sessionGuardRef.current;
    if (dataOwnerRef.current?.userId !== account.id || dataRef.current !== data) return undefined;
    const token = guard.capture(account.id);
    if (!token) return undefined;
    const timeout = window.setTimeout(async () => {
      if (!guard.isCurrent(token) || dataOwnerRef.current?.userId !== account.id || dataRef.current !== data) return;
      setCloudStatus("saving");
      setCloudError("");
      try {
        const saved = await enqueueCloudSnapshot(
          cloudWriteQueueRef,
          guard,
          token,
          data,
          () => dataOwnerRef.current?.userId === account.id && dataRef.current === data,
        );
        if (saved && guard.isCurrent(token) && dataOwnerRef.current?.userId === account.id && dataRef.current === data) {
          setCloudStatus("synced");
        }
      } catch (error) {
        if (!guard.isCurrent(token)) return;
        console.error("Could not sync Focus Flow data.", error);
        setCloudError(error.message || "Could not sync your latest changes.");
        setCloudStatus("error");
      }
    }, 500);
    return () => {
      window.clearTimeout(timeout);
      guard.cancel(token);
    };
  }, [data, account, cloudReady]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error(supabaseConfigError || "Supabase is not configured.");
    const { data: result, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!result.user) throw new Error("Supabase did not return a signed-in user.");
    await connectAccount(result.user);
  }, [connectAccount]);

  const signUp = useCallback(async (email, password) => {
    if (!supabase) throw new Error(supabaseConfigError || "Supabase is not configured.");
    const { data: result, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (!result.session || !result.user) return false;
    await connectAccount(result.user);
    return true;
  }, [connectAccount]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    showAnonymousData("loading");
    const logoutGeneration = sessionGuardRef.current.generation;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      if (sessionGuardRef.current.generation === logoutGeneration && !sessionGuardRef.current.userId) {
        setCloudStatus("signed-out");
      }
    } catch (error) {
      if (sessionGuardRef.current.generation === logoutGeneration && !sessionGuardRef.current.userId) {
        setCloudStatus("error");
        setCloudError(error.message || "Could not complete sign-out. Account data remains hidden on this device.");
      }
      throw error;
    }
  }, [showAnonymousData]);

  const deleteAccount = useCallback(async () => {
    if (!supabase || !account) throw new Error("Sign in before deleting an account.");
    const guard = sessionGuardRef.current;
    if (guard.userId !== account.id || !cloudReadyRef.current) {
      throw new Error("Wait for account sync to finish before deleting this account.");
    }
    const token = guard.capture(account.id);
    if (!token) throw new Error("Your account session changed. Sign in again before deleting it.");
    cloudReadyRef.current = false;
    setCloudReady(false);
    let cloudDeleted = false;
    try {
      const deletion = await guard.execute(token, async (signal) => {
        const { data: result, error } = await supabase.functions.invoke("delete-account", { body: {}, signal });
        if (error) {
          let message = error.message || "The account could not be deleted.";
          if (error.context instanceof Response) {
            const details = await error.context.json().catch(() => null);
            if (typeof details?.error === "string") message = details.error;
          }
          throw new Error(message);
        }
        if (result?.deleted !== true) throw new Error("The account deletion response was not confirmed.");
      });
      if (!deletion.current || !guard.isCurrent(token) || accountIdRef.current !== account.id) {
        throw new Error("Account deletion was interrupted because the signed-in account changed.");
      }

      cloudDeleted = true;
      const deletedUserId = account.id;
      guard.invalidate();
      accountIdRef.current = null;
      connectionRef.current = null;
      dataOwnerRef.current = null;
      cloudReadyRef.current = false;
      cloudConflictRef.current = null;
      let localCleanupError = null;
      try {
        clearAccountLocalData(deletedUserId);
        cleanupRecoveryUserIdRef.current = null;
        setCleanupRecoveryUserId(null);
      } catch (error) {
        localCleanupError = error;
        cleanupRecoveryUserIdRef.current = deletedUserId;
        setCleanupRecoveryUserId(deletedUserId);
        console.error("Cloud account deleted, but browser cleanup failed.", error);
      }

      try {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error) throw error;
      } catch (error) {
        console.error("Cloud account deleted, but local sign-out failed.", error);
      }
      showAnonymousData(localCleanupError ? "error" : "signed-out");

      if (localCleanupError) {
        throw new Error("The account was deleted in the cloud, but its local browser snapshot could not be cleared. Use the recovery action in Settings.");
      }
    } catch (error) {
      if (!cloudDeleted && guard.isCurrent(token) && accountIdRef.current === account.id) {
        cloudReadyRef.current = true;
        setCloudReady(true);
        setCloudStatus("error");
        setCloudError(error.message || "The account could not be deleted.");
      }
      throw error;
    } finally {
      guard.cancel(token);
    }
  }, [account, showAnonymousData]);

  const retryLocalCleanup = useCallback(() => {
    const userId = cleanupRecoveryUserIdRef.current;
    if (!userId) return;
    clearAccountLocalData(userId);
    cleanupRecoveryUserIdRef.current = null;
    setCleanupRecoveryUserId(null);
    setCloudError("");
    setCloudStatus("signed-out");
  }, []);

  const retryCloudSync = useCallback(() => {
    if (account) void connectAccount(account);
  }, [account, connectAccount]);

  const importLegacyData = useCallback(async () => {
    if (!account || !cloudReadyRef.current || sessionGuardRef.current.userId !== account.id) {
      throw new Error("Sign in and finish account sync before importing device data.");
    }
    const guard = sessionGuardRef.current;
    const token = guard.capture(account.id);
    if (!token) throw new Error("Your account session changed. Import cancelled.");
    const confirmed = window.confirm(
      "Import the previous anonymous browser copy into this account? This replaces the account copy and can also replace the current signed-in account data.",
    );
    if (!confirmed) {
      guard.cancel(token);
      throw new Error("Import cancelled.");
    }
    if (!guard.isCurrent(token) || accountIdRef.current !== account.id || !cloudReadyRef.current) {
      guard.cancel(token);
      throw new Error("The signed-in account changed. Import cancelled.");
    }
    const legacyData = mergeSavedData(readLegacyLocalData(initialData));
    setCloudStatus("saving");
    try {
      const imported = await guard.run(token, async () => {
        const saved = await enqueueCloudSnapshot(
          cloudWriteQueueRef,
          guard,
          token,
          legacyData,
          () => accountIdRef.current === account.id && cloudReadyRef.current,
        );
        if (!saved) throw new Error("The signed-in account changed during import.");
        return legacyData;
      }, (snapshot) => {
        if (!guard.isCurrent(token) || accountIdRef.current !== account.id || !cloudReadyRef.current) return;
        dataOwnerRef.current = { kind: "account", userId: account.id };
        dataRef.current = snapshot;
        writeAccountLocalData(account.id, snapshot);
        setData(snapshot);
        setStage(snapshot.hasOnboarded ? "app" : "welcome");
        setCloudStatus("synced");
      });
      if (!imported || !guard.isCurrent(token) || accountIdRef.current !== account.id || !cloudReadyRef.current) {
        throw new Error("The signed-in account changed before the import completed. No local account data was changed.");
      }
    } catch (error) {
      if (guard.isCurrent(token)) {
        setCloudError(error.message || "Could not import the browser copy.");
        setCloudStatus("error");
      }
      throw error;
    } finally {
      guard.cancel(token);
    }
  }, [account]);

  const resolveCloudConflict = useCallback(async (useCloudData) => {
    const conflict = cloudConflictRef.current;
    if (
      !conflict
      || conflict !== cloudConflict
      || conflict.generation !== sessionGuardRef.current.generation
      || sessionGuardRef.current.userId !== conflict.userId
      || accountIdRef.current !== conflict.userId
    ) return;
    const guard = sessionGuardRef.current;
    const token = guard.capture(conflict.userId);
    if (!token) return;
    setConflictBusy(true);
    setCloudError("");
    try {
      const selectedData = useCloudData ? conflict.cloudData : conflict.localData;
      if (!selectedData) {
        throw new Error("No verified account-local copy is available.");
      }
      if (!guard.isCurrent(token) || cloudConflictRef.current !== conflict) return;
      const resolved = await guard.run(token, async () => {
        if (!useCloudData) {
          const saved = await enqueueCloudSnapshot(
            cloudWriteQueueRef,
            guard,
            token,
            selectedData,
            () => cloudConflictRef.current === conflict && accountIdRef.current === conflict.userId,
          );
          if (!saved) throw new Error("The signed-in account changed during conflict resolution.");
        }
        return selectedData;
      }, (snapshot) => {
        if (!guard.isCurrent(token) || cloudConflictRef.current !== conflict) return;
        dataOwnerRef.current = { kind: "account", userId: conflict.userId };
        dataRef.current = snapshot;
        writeAccountLocalData(conflict.userId, snapshot);
        setData(snapshot);
        setStage(snapshot.hasOnboarded ? "app" : "welcome");
        cloudConflictRef.current = null;
        setCloudConflict(null);
        cloudReadyRef.current = true;
        setCloudReady(true);
        setCloudStatus("synced");
      });
      if (!resolved || !guard.isCurrent(token) || cloudConflictRef.current === conflict) return;
      notify(useCloudData ? "Your account’s focus space is ready" : "This device’s focus space is now in your account");
    } catch (error) {
      if (!guard.isCurrent(token) || cloudConflictRef.current !== conflict) return;
      console.error("Could not resolve the Focus Flow sync choice.", error);
      setCloudError(error.message || "Could not save your chosen copy.");
      setCloudStatus("conflict");
    } finally {
      if (guard.isCurrent(token)) setConflictBusy(false);
      guard.cancel(token);
    }
  }, [cloudConflict, notify]);

  const finishOnboarding = useCallback((answers) => {
    setData((current) => ({
      ...current,
      hasOnboarded: true,
      profile: {
        ...current.profile,
        name: answers.name.trim() || "Friend",
        goal: answers.goal,
        dailyHours: answers.dailyHours,
        distraction: answers.distraction,
        focusMinutes: answers.focusMinutes,
        dailyGoalMinutes: answers.dailyHours === "Under 1 hour" ? 45 : answers.dailyHours === "1–2 hours" ? 90 : answers.dailyHours === "4+ hours" ? 180 : 120,
      },
      selectedApps: answers.apps,
    }));
    setStage("app");
    notify("Your focus space is ready. Make it yours ✦");
  }, [notify]);

  const saveTask = useCallback(async (draft) => {
    if (typeof draft.title !== "string" || !draft.title.trim() || draft.title.length > 200) {
      throw new Error("Enter a task title up to 200 characters.");
    }
    if (typeof draft.description !== "string" || draft.description.length > 2000) {
      throw new Error("Keep the task description under 2,000 characters.");
    }
    if (!isDateKey(draft.dueDate)) throw new Error("Choose a valid due date.");
    if (draft.dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.dueTime)) {
      throw new Error("Choose a valid due time.");
    }
    if (!["low", "medium", "high"].includes(draft.priority)) throw new Error("Choose a valid task priority.");
    if (draft.reminderEnabled && (!draft.dueTime || ![5, 10, 15, 30, 60].includes(draft.reminderMinutesBefore))) {
      throw new Error("A task reminder needs a due time and a valid reminder interval.");
    }
    if (draft.reminderEnabled && "Notification" in window && Notification.permission === "default") {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") notify("Browser alerts weren’t allowed; this reminder will still appear while FocusFlow is open.");
      } catch (error) {
        console.error("Could not request task notification permission.", error);
        notify("Browser alerts could not be enabled; this reminder will still appear while FocusFlow is open.");
      }
    } else if (draft.reminderEnabled && !("Notification" in window)) {
      notify("Browser alerts are unavailable; this reminder will appear while FocusFlow is open.");
    }
    const now = new Date().toISOString();
    const normalizedTask = normalizeTask({
      ...draft,
      id: draft.id || crypto.randomUUID(),
      createdAt: draft.createdAt || now,
      updatedAt: now,
    });
    if (!normalizedTask) throw new Error("This task is missing a valid title or identifier.");
    setData((current) => {
      const exists = current.tasks.some((task) => task.id === normalizedTask.id);
      return {
        ...current,
        tasks: exists
          ? current.tasks.map((task) => task.id === normalizedTask.id ? normalizedTask : task)
          : [...current.tasks, normalizedTask],
      };
    });
    notify(draft.id ? "Task updated" : "Added to your planner");
  }, [notify]);

  const toggleTask = useCallback((task) => {
    setData((current) => {
      const currentTask = current.tasks.find((item) => item.id === task.id);
      if (!currentTask) return current;
      const completed = !currentTask.completed;
      return {
        ...current,
        tasks: current.tasks.map((item) => item.id === task.id ? {
          ...item,
          completed,
          done: completed,
          updatedAt: new Date().toISOString(),
        } : item),
        xp: completed ? current.xp + 15 : current.xp,
      };
    });
    notify(task.completed ? "Task moved back to your list" : "A little win — +15 flow points");
  }, [notify]);

  const deleteTask = useCallback((task) => {
    setData((current) => ({ ...current, tasks: current.tasks.filter((item) => item.id !== task.id) }));
    notify("Task removed from your planner");
  }, [notify]);

  const startTaskFocus = useCallback((task) => {
    const timerKey = getFocusTimerStorageKey(account?.id || "anonymous");
    try {
      const savedTimer = window.sessionStorage.getItem(timerKey);
      if (savedTimer) {
        const timer = JSON.parse(savedTimer);
        const pausedFocus = timer.mode === "focus"
          && !timer.finished
          && Number.isFinite(timer.remaining)
          && timer.remaining < timer.duration * 60;
        if (timer.running || pausedFocus) {
          setFocusTask(timer.task ? { ...timer.task, ownerId: account?.id || null } : null);
          setPage("focus");
          notify(timer.task?.title
            ? `Finish or reset your current session for “${timer.task.title}” before starting another task.`
            : "Finish or reset your current focus session before starting this task.");
          return;
        }
      }
    } catch (error) {
      console.error("Could not verify the current focus timer before switching tasks.", error);
      notify("Could not verify the current timer. Open the focus room and reset it before starting a task.");
      return;
    }
    setFocusTask({ id: task.id, title: task.title, ownerId: account?.id || null });
    setPage("focus");
  }, [account?.id, notify]);

  const completeSession = useCallback((mode, minutes, taskContext, timerRunId) => {
    setData((current) => {
      if (current.sessions.some((session) => session.timerRunId === timerRunId)) return current;
      return {
        ...current,
        sessions: [{
          id: crypto.randomUUID(),
          timerRunId,
          startedAt: new Date().toISOString(),
          durationMinutes: minutes,
          type: mode,
          ...(mode === "focus" && taskContext?.id ? { taskId: taskContext.id, taskTitle: taskContext.title } : {}),
        }, ...current.sessions],
        xp: mode === "focus" ? current.xp + Math.max(10, Math.round(minutes * 1.4)) : current.xp,
      };
    });
    if (mode === "focus") notify(`Beautiful focus session. +${Math.max(10, Math.round(minutes * 1.4))} flow points ✦`);
    else notify("Break complete. Ready when you are.");
    if (data.settings.notifications && "Notification" in window && Notification.permission === "granted") {
      new Notification(mode === "focus" ? "Focus Flow · Session complete" : "Focus Flow · Break complete", {
        body: mode === "focus" ? "You showed up for yourself. Take a mindful break." : "Your break is over. Return when you feel ready.",
      });
    }
  }, [data.settings.notifications, notify]);

  const toggleApp = useCallback((appName) => {
    setData((current) => ({
      ...current,
      selectedApps: current.selectedApps.includes(appName)
        ? current.selectedApps.filter((app) => app !== appName)
        : [...current.selectedApps, appName],
    }));
  }, []);

  const toggleRule = useCallback((rule) => {
    setData((current) => ({ ...current, rules: { ...current.rules, [rule]: !current.rules[rule] } }));
  }, []);

  const changeSetting = useCallback((setting, value) => {
    setData((current) => ({ ...current, settings: { ...current.settings, [setting]: value } }));
  }, []);

  const saveProfile = useCallback((profile) => {
    setData((current) => ({ ...current, profile: { ...current.profile, ...profile } }));
  }, []);

  const resetData = useCallback(() => {
    const storageScope = account ? "this browser and your synced account" : "this browser";
    if (!window.confirm(`Start over? This clears your Focus Flow data saved in ${storageScope}.`)) return;
    const reset = initialData();
    setData(reset);
    dataRef.current = reset;
    if (account) {
      writeAccountLocalData(account.id, reset);
    } else {
      writeLegacyLocalData(reset);
    }
    setPage("home");
    setStage("welcome");
    notify(account ? "Your Focus Flow data has been reset" : "Your local Focus Flow data has been reset");
  }, [account, notify]);

  const claimReward = useCallback((rewardId) => {
    setData((current) => current.claimedRewards.includes(rewardId) ? current : {
      ...current,
      claimedRewards: [...current.claimedRewards, rewardId],
      xp: current.xp + 10,
    });
    notify("Badge collected — and 10 flow points for you ✦");
  }, [notify]);

  const getAiReply = useCallback(async (message, context) => {
    if (!supabase) throw new Error("Sign in with a configured Supabase project to use the live AI coach.");
    const { data: result, error } = await supabase.functions.invoke("flow-coach", { body: { message, context } });
    if (error) {
      let message = error.message;
      if (error.context instanceof Response) {
        const details = await error.context.json().catch(() => null);
        if (typeof details?.error === "string") message = details.error;
      }
      throw new Error(message);
    }
    if (typeof result?.reply !== "string" || !result.reply.trim()) throw new Error("The AI coach returned an invalid response.");
    return result.reply.trim();
  }, []);

  if (stage !== "app") {
    return (
      <>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={stage} className="stage-transition" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .24 }}>
            {stage === "welcome"
              ? <Welcome onStart={() => setStage("onboarding")} />
              : <Onboarding onBack={() => setStage("welcome")} onFinish={finishOnboarding} initialName={data.hasOnboarded ? data.profile.name : ""} />}
          </motion.div>
        </AnimatePresence>
          {cloudConflict && <CloudConflictDialog busy={conflictBusy} error={cloudError} hasLocalCopy={Boolean(cloudConflict.localData)} onUseCloud={() => resolveCloudConflict(true)} onKeepLocal={() => resolveCloudConflict(false)} />}
      </>
    );
  }

  const props = {
    profile: data.profile,
    tasks: data.tasks,
    sessions: data.sessions,
    xp: data.xp,
    sound: data.settings.sound,
    onNavigate: setPage,
    onToast: notify,
  };
  const activeFocusTask = focusTask?.ownerId === (account?.id || null) ? focusTask : null;
  const todayKey = dateKey(new Date());
  const focusToday = data.sessions
    .filter((session) => session.type === "focus" && dateKey(new Date(session.startedAt)) === todayKey)
    .reduce((total, session) => total + session.durationMinutes, 0);
  const coachContext = {
    goal: data.profile.goal,
    dailyGoalMinutes: data.profile.dailyGoalMinutes,
    preferredFocusMinutes: data.profile.focusMinutes,
    focusMinutesToday: focusToday,
    totalFocusSessions: data.sessions.filter((session) => session.type === "focus").length,
    openTaskCount: data.tasks.filter((task) => !task.done).length,
    completedTaskCount: data.tasks.filter((task) => task.done).length,
  };
  let pageContent;
  switch (page) {
    case "focus":
      pageContent = <FocusPage {...props} task={activeFocusTask} timerOwner={account?.id || "anonymous"} onComplete={completeSession} />;
      break;
    case "planner":
      pageContent = <Planner {...props} onSaveTask={saveTask} onToggleTask={toggleTask} onDeleteTask={deleteTask} onStartFocus={startTaskFocus} />;
      break;
    case "distractions":
      pageContent = <Distractions selectedApps={data.selectedApps} rules={data.rules} onToggleApp={toggleApp} onToggleRule={toggleRule} onToast={notify} />;
      break;
    case "analytics":
      pageContent = <AnalyticsScreen sessions={data.sessions} tasks={data.tasks} profile={data.profile} />;
      break;
    case "coach":
      pageContent = <Coach profile={data.profile} tasks={data.tasks} sessions={data.sessions} context={coachContext} isLiveCoach={Boolean(account && supabase)} getAiReply={getAiReply} onToast={notify} />;
      break;
    case "rewards":
      pageContent = <Rewards xp={data.xp} sessions={data.sessions} tasks={data.tasks} claimedRewards={data.claimedRewards} onClaim={claimReward} onToast={notify} />;
      break;
    case "settings":
      pageContent = <Settings profile={data.profile} backupData={data} settings={data.settings} account={account} onProfileChange={saveProfile} onSettingChange={changeSetting} onReset={resetData} onToast={notify} accountPanel={<AccountPanel user={account} status={cloudStatus} error={cloudError} isConfigured={Boolean(supabase)} configError={supabaseConfigError} onSignIn={signIn} onSignUp={signUp} onSignOut={signOut} onRetry={retryCloudSync} onImportLegacy={importLegacyData} onDeleteAccount={deleteAccount} cleanupRecoveryPending={Boolean(cleanupRecoveryUserId)} onRetryLocalCleanup={retryLocalCleanup} />} />;
      break;
    default:
      pageContent = <Dashboard {...props} onSaveTask={saveTask} onToggleTask={toggleTask} onDeleteTask={deleteTask} onStartFocus={startTaskFocus} />;
  }

  return (
    <motion.div className={`app accent-${data.profile.accent || "lime"}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      <AppShell page={page} onNavigate={setPage} profile={data.profile} xp={data.xp}>
        <div className="gsap-entrance"><Suspense fallback={<div className="screen-loading"><span />Opening your space…</div>}>{pageContent}</Suspense></div>
      </AppShell>
      <Toast message={toast} />
      {cloudConflict && <CloudConflictDialog busy={conflictBusy} error={cloudError} hasLocalCopy={Boolean(cloudConflict.localData)} onUseCloud={() => resolveCloudConflict(true)} onKeepLocal={() => resolveCloudConflict(false)} />}
    </motion.div>
  );
}
