import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { AppShell, Toast } from "./components/AppShell";
import AccountPanel from "./components/AccountPanel";
import CloudConflictDialog from "./components/CloudConflictDialog";
import Onboarding from "./components/Onboarding";
import Welcome from "./components/Welcome";
import { dateKey, initialData, mergeSavedData, readSavedData } from "./data";
import { supabase, supabaseConfigError } from "./lib/supabase";

const AnalyticsScreen = lazy(() => import("./screens/Analytics"));
const Coach = lazy(() => import("./screens/Coach"));
const Dashboard = lazy(() => import("./screens/Dashboard"));
const Distractions = lazy(() => import("./screens/Distractions"));
const FocusPage = lazy(() => import("./screens/FocusPage"));
const Rewards = lazy(() => import("./screens/Rewards"));
const Settings = lazy(() => import("./screens/Settings"));

async function saveCloudSnapshot(userId, snapshot) {
  const { error } = await supabase
    .from("focus_flow_data")
    .upsert({ user_id: userId, data: snapshot, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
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
  const dataRef = useRef(data);
  const toastTimeout = useRef(0);
  dataRef.current = data;

  useEffect(() => {
    try {
      window.localStorage.setItem("focus-flow-state", JSON.stringify(data));
    } catch (error) {
      console.error("Could not save Focus Flow data.", error);
    }
  }, [data]);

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

  const connectAccount = useCallback(async (user) => {
    if (!supabase) return;
    setAccount(user);
    setCloudReady(false);
    setCloudStatus("loading");
    setCloudError("");
    try {
      const { data: row, error } = await supabase
        .from("focus_flow_data")
        .select("data")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (row) {
        setCloudConflict({ userId: user.id, data: mergeSavedData(row.data) });
        setCloudStatus("conflict");
        return;
      }
      await saveCloudSnapshot(user.id, dataRef.current);
      setCloudReady(true);
      setCloudStatus("synced");
    } catch (error) {
      console.error("Could not connect the Focus Flow account.", error);
      setCloudError(error.message || "Could not load your account data.");
      setCloudStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setCloudStatus("local");
      return undefined;
    }
    let active = true;
    supabase.auth.getSession().then(({ data: sessionData, error }) => {
      if (!active) return;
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
    const { data: authData } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setAccount(null);
        setCloudReady(false);
        setCloudConflict(null);
        setCloudError("");
        setCloudStatus("signed-out");
      }
    });
    return () => {
      active = false;
      authData.subscription.unsubscribe();
    };
  }, [connectAccount]);

  useEffect(() => {
    if (!supabase || !account || !cloudReady) return undefined;
    let active = true;
    const timeout = window.setTimeout(async () => {
      setCloudStatus("saving");
      setCloudError("");
      try {
        await saveCloudSnapshot(account.id, data);
        if (active) setCloudStatus("synced");
      } catch (error) {
        if (!active) return;
        console.error("Could not sync Focus Flow data.", error);
        setCloudError(error.message || "Could not sync your latest changes.");
        setCloudStatus("error");
      }
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timeout);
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
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const retryCloudSync = useCallback(() => {
    if (account) void connectAccount(account);
  }, [account, connectAccount]);

  const resolveCloudConflict = useCallback(async (useCloudData) => {
    if (!cloudConflict) return;
    setConflictBusy(true);
    setCloudError("");
    try {
      if (useCloudData) {
        setData(cloudConflict.data);
        setStage(cloudConflict.data.hasOnboarded ? "app" : "welcome");
      } else {
        await saveCloudSnapshot(cloudConflict.userId, dataRef.current);
      }
      setCloudConflict(null);
      setCloudReady(true);
      setCloudStatus("synced");
      notify(useCloudData ? "Your account’s focus space is ready" : "This device’s focus space is now in your account");
    } catch (error) {
      console.error("Could not resolve the Focus Flow sync choice.", error);
      setCloudError(error.message || "Could not save your chosen copy.");
      setCloudStatus("conflict");
    } finally {
      setConflictBusy(false);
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

  const addTask = useCallback((title) => {
    setData((current) => ({
      ...current,
      tasks: [...current.tasks, { id: crypto.randomUUID(), title, subject: "Personal", due: "Today", done: false }],
    }));
    notify("Added to today’s priorities");
  }, [notify]);

  const toggleTask = useCallback((task) => {
    setData((current) => ({
      ...current,
      tasks: current.tasks.map((item) => item.id === task.id ? { ...item, done: !item.done } : item),
      xp: task.done ? current.xp : current.xp + 15,
    }));
    notify(task.done ? "Task moved back to your list" : "A little win — +15 flow points");
  }, [notify]);

  const completeSession = useCallback((mode, minutes) => {
    setData((current) => ({
      ...current,
      sessions: [{ id: crypto.randomUUID(), startedAt: new Date().toISOString(), durationMinutes: minutes, type: mode }, ...current.sessions],
      xp: mode === "focus" ? current.xp + Math.max(10, Math.round(minutes * 1.4)) : current.xp,
    }));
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
    setData(initialData());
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
        {cloudConflict && <CloudConflictDialog busy={conflictBusy} error={cloudError} onUseCloud={() => resolveCloudConflict(true)} onKeepLocal={() => resolveCloudConflict(false)} />}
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
      pageContent = <FocusPage {...props} onComplete={completeSession} />;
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
      pageContent = <Settings profile={data.profile} backupData={data} settings={data.settings} account={account} onProfileChange={saveProfile} onSettingChange={changeSetting} onReset={resetData} onToast={notify} accountPanel={<AccountPanel user={account} status={cloudStatus} error={cloudError} isConfigured={Boolean(supabase)} configError={supabaseConfigError} onSignIn={signIn} onSignUp={signUp} onSignOut={signOut} onRetry={retryCloudSync} />} />;
      break;
    default:
      pageContent = <Dashboard {...props} onAddTask={addTask} onToggleTask={toggleTask} />;
  }

  return (
    <motion.div className={`app accent-${data.profile.accent || "lime"}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      <AppShell page={page} onNavigate={setPage} profile={data.profile} xp={data.xp}>
        <div className="gsap-entrance"><Suspense fallback={<div className="screen-loading"><span />Opening your space…</div>}>{pageContent}</Suspense></div>
      </AppShell>
      <Toast message={toast} />
      {cloudConflict && <CloudConflictDialog busy={conflictBusy} error={cloudError} onUseCloud={() => resolveCloudConflict(true)} onKeepLocal={() => resolveCloudConflict(false)} />}
    </motion.div>
  );
}
