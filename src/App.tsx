import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Timer, 
  CheckSquare, 
  BarChart2, 
  Settings, 
  Lock,
  Unlock, 
  Plus, 
  Trash2, 
  AlertTriangle,
  Flame,
  Clock,
  TrendingUp,
  X
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart,
  Area
} from 'recharts';

// --- Types ---

declare const chrome: any;

enum AppState {
  IDLE = 'IDLE',
  TASK_ACTIVE = 'TASK_ACTIVE',
  TIMER_ACTIVE = 'TIMER_ACTIVE',
  REWARD_ACTIVE = 'REWARD_ACTIVE',
  COOLDOWN_ACTIVE = 'COOLDOWN_ACTIVE',
  STRICT_LOCK = 'STRICT_LOCK',
  TRANSITIONING = 'TRANSITIONING'
}

type Tab = 'focus' | 'tasks' | 'stats' | 'settings';
type Mode = 'TIMER' | 'TASK';
type Theme = 'neonViolet' | 'candyLight' | 'cyberLime' | 'forestEmber';

const THEMES: Record<Theme, {
  name: string;
  bg: string;
  surface: string;
  accent: string;
  strictAccent: string;
  textPrimary: string;
  textSecondary: string;
  btnText: string;
  blockGlow: string;
  gradients: {
    background: string;
    strict: string;
    cooldown: string;
  };
  graphBars: string;
  graphTrend: string;
}> = {
  // FROM IMAGE_C075D8.JPG (LYNA DAY 3) - THE "NEON VIOLET"
  neonViolet: {
    name: 'Lyna Violet',
    bg: '#050C38', // Deepest Indigo
    surface: '#1B2062', // Mid-Indigo
    accent: '#FF5A57', // Sunset Coral
    strictAccent: '#6700A3', // Electric Purple
    textPrimary: '#FCCBF0', // Soft Pink
    textSecondary: '#E02F75', // Deep Pink
    btnText: '#050C38',
    blockGlow: '#FF5A57',
    gradients: {
      background: 'linear-gradient(180deg, #1B2062 0%, #050C38 100%)',
      // High-energy 3-stop transition: Coral -> Deep Pink -> Electric Purple
      strict: 'linear-gradient(180deg, #FF5A57 0%, #E02F75 45%, #6700A3 100%)',
      cooldown: 'radial-gradient(circle at top right, #FCCBF0 0%, #6700A3 100%)'
    },
    graphBars: '#FF5A57',
    graphTrend: '#E02F75',
  },

  // FROM IMAGE_C07555.PNG (ALIBI_D) - THE "CANDY LIGHT"
  candyLight: {
    name: 'Alibi Pink',
    bg: '#F5F5F5', // Light neutral background
    surface: '#FFC6E3', // Soft Pink
    accent: '#F859B5', // Hot Pink
    strictAccent: '#6800C7', // Deep Violet
    textPrimary: '#6800C7', 
    textSecondary: '#FE60A1', // Rose
    btnText: '#FFFFFF',
    blockGlow: '#F859B5',
    gradients: {
      background: 'linear-gradient(135deg, #F5F5F5 0%, #FFC6E3 100%)',
      // The Alibi_D signature: Pink to Blue-Purple leak
      strict: 'linear-gradient(180deg, #FE60A1 0%, #EA7EF9 50%, #68ACFF 100%)',
      cooldown: 'linear-gradient(180deg, #FFC6E3 0%, #F859B5 100%)'
    },
    graphBars: '#F859B5',
    graphTrend: '#EA7EF9',
  },

  // FROM IMAGE_C07515.PNG (ALIBI_D DAY 1) - THE "CYBER LIME"
  cyberLime: {
    name: 'Alibi Cobalt',
    bg: '#F0F2F5', 
    surface: '#BEFEBD', // Lime Mint
    accent: '#4734DD', // Cobalt Blue
    strictAccent: '#75FD7F', // Neon Lime
    textPrimary: '#4734DD',
    textSecondary: '#64B4A1', // Muted Teal
    btnText: '#FFFFFF',
    blockGlow: '#4734DD',
    gradients: {
      background: 'linear-gradient(180deg, #F0F2F5 0%, #BEFEBD 100%)',
      // Aggressive transition: Lime -> Teal -> Cobalt
      strict: 'linear-gradient(180deg, #75FD7F 0%, #64B4A1 50%, #4734DD 100%)',
      cooldown: 'linear-gradient(180deg, #BE83FF 0%, #4532DC 100%)'
    },
    graphBars: '#4734DD',
    graphTrend: '#75FD7F',
  },

  // FROM IMAGE_C07575.JPG (LYNA DAY 6) - THE "FOREST EMBER"
  forestEmber: {
    name: 'Lyna Forest',
    bg: '#003332', // Deep Forest
    surface: '#034C36', // Dark Emerald
    accent: '#FF812B', // Vivid Orange
    strictAccent: '#145844', // Forest Shine
    textPrimary: '#F2E0DF', // Off-White
    textSecondary: '#BDCDCF', // Pale Blue-Grey
    btnText: '#003332',
    blockGlow: '#FF812B',
    gradients: {
      background: 'linear-gradient(180deg, #034C36 0%, #003332 100%)',
      // Complex Earth-to-Fire transition
      strict: 'linear-gradient(180deg, #E3B8B8 0%, #145844 50%, #FF812B 100%)',
      cooldown: 'linear-gradient(180deg, #BDCDCF 0%, #034C36 100%)'
    },
    graphBars: '#FF812B',
    graphTrend: '#024034',
  }
};

interface Task {
  id: string;
  title: string;
  completed: boolean;
}

interface Stats {
  totalFocusMinutes: number;
  streak: number;
  longestStreak: number;
  lastStreakDate: string | null;
  dailyLog: Record<string, number>;
  brokenSessionsCount: number;
  brokenSessionsLog: number[];
}

interface SettingsData {
  strictMode: boolean;
  rewardWindow: number;
  cooldownBase: number;
  cooldownMultiplier: number;
  minFocusForStreak: number;
}

// --- Storage Helper (Hybrid chrome.storage.local / localStorage) ---
const storage = {
  get: async (keys: string[]): Promise<any> => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.get(keys, (result) => resolve(result));
      });
    }
    const data: any = {};
    keys.forEach(key => {
      const val = localStorage.getItem(`deeplock_${key}`);
      data[key] = val ? JSON.parse(val) : null;
    });
    return data;
  },
  set: async (data: any): Promise<void> => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.set(data, () => resolve());
      });
    }
    Object.entries(data).forEach(([key, val]) => {
      localStorage.setItem(`deeplock_${key}`, JSON.stringify(val));
    });
  }
};

// --- Messaging Helper ---
const sendMessage = async (message: any): Promise<any> => {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response) => resolve(response));
    });
  }
  console.log('Simulated Message:', message);
  return { success: true };
};

// --- Components ---

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('focus');
  const [theme, setTheme] = useState<Theme>('neonViolet');
  
  // Core State
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [session, setSession] = useState<{ endTime: number; duration: number; mode: Mode; startTime: number } | null>(null);
  const [rewardEndTime, setRewardEndTime] = useState<number | null>(null);
  const [cooldownEndTime, setCooldownEndTime] = useState<number | null>(null);
  const [transitionEndTime, setTransitionEndTime] = useState<number | null>(null);
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [blockedSites, setBlockedSites] = useState<string[]>([]);
  const [newSite, setNewSite] = useState('');
  
  const [stats, setStats] = useState<Stats>({
    totalFocusMinutes: 0,
    streak: 0,
    longestStreak: 0,
    lastStreakDate: null,
    dailyLog: {},
    brokenSessionsCount: 0,
    brokenSessionsLog: []
  });
  const [settings, setSettings] = useState<SettingsData>({
    strictMode: false,
    rewardWindow: 20,
    cooldownBase: 5,
    cooldownMultiplier: 2,
    minFocusForStreak: 30
  });

  // UI State
  const [timeLeft, setTimeLeft] = useState(0);
  const [mode, setMode] = useState<Mode>('TIMER');
  const [selectedDuration, setSelectedDuration] = useState(45);
  const [showFriction, setShowFriction] = useState(false);
  const [frictionTime, setFrictionTime] = useState(15);
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditingTimer, setIsEditingTimer] = useState(false);
  const [tempDuration, setTempDuration] = useState('45');

  // Initial Load
  useEffect(() => {
    const loadData = async () => {
      const data = await storage.get(['state', 'session', 'rewardEndTime', 'cooldownEndTime', 'tasks', 'stats', 'settings', 'theme', 'blockedSites']);
      
      // Batch updates to avoid intermediate IDLE states
      if (data.state) setState(data.state);
      if (data.session) {
        setSession(data.session);
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((data.session.endTime - now) / 1000));
        setTimeLeft(remaining);
      }
      if (data.rewardEndTime) setRewardEndTime(data.rewardEndTime);
      if (data.cooldownEndTime) setCooldownEndTime(data.cooldownEndTime);
      if (data.tasks) setTasks(data.tasks);
      if (data.stats) setStats(data.stats);
      if (data.settings) setSettings(data.settings);
      if (data.theme && THEMES[data.theme as Theme]) setTheme(data.theme);
      if (data.blockedSites) setBlockedSites(data.blockedSites);
      
      setIsLoaded(true);
    };
    loadData();

    // Listen for storage changes (from background script)
    const handleStorageChange = (changes: any, area: string) => {
      if (area === 'local') {
        if (changes.state) setState(changes.state.newValue);
        if (changes.session) setSession(changes.session.newValue);
        if (changes.rewardEndTime) setRewardEndTime(changes.rewardEndTime.newValue);
        if (changes.cooldownEndTime) setCooldownEndTime(changes.cooldownEndTime.newValue);
        if (changes.tasks) setTasks(changes.tasks.newValue);
        if (changes.stats) setStats(changes.stats.newValue);
        if (changes.settings) setSettings(changes.settings.newValue);
        if (changes.theme) setTheme(changes.theme.newValue);
        if (changes.blockedSites) setBlockedSites(changes.blockedSites.newValue);
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }
  }, []);

  const isLocked = [AppState.TASK_ACTIVE, AppState.TIMER_ACTIVE, AppState.STRICT_LOCK, AppState.TRANSITIONING, AppState.COOLDOWN_ACTIVE].includes(state);

  // Theme Effect
  useEffect(() => {
    const activeTheme = THEMES[theme] || THEMES['neonViolet'];
    const root = document.documentElement;
    
    const isStrict = settings.strictMode && isLocked;
    const isReward = state === AppState.REWARD_ACTIVE;
    
    // Base Colors
    root.style.setProperty('--color-bg', activeTheme.bg);
    root.style.setProperty('--color-surface', activeTheme.surface);
    root.style.setProperty('--color-accent', isStrict ? activeTheme.strictAccent : activeTheme.accent);
    root.style.setProperty('--color-text-primary', activeTheme.textPrimary);
    root.style.setProperty('--color-text-secondary', activeTheme.textSecondary);
    root.style.setProperty('--color-btn-text', activeTheme.btnText);
    
    // Special Gradients
    let currentGradient = activeTheme.gradients.background;
    if (isStrict || state === AppState.TASK_ACTIVE || state === AppState.TIMER_ACTIVE) {
      currentGradient = activeTheme.gradients.strict;
    } else if (state === AppState.COOLDOWN_ACTIVE) {
      currentGradient = activeTheme.gradients.cooldown;
    }
    
    root.style.setProperty('--background-gradient', currentGradient);
    root.style.setProperty('--strict-gradient', activeTheme.gradients.strict);
    root.style.setProperty('--cooldown-gradient', activeTheme.gradients.cooldown);
    root.style.setProperty('--color-accent-gradient', isStrict ? activeTheme.gradients.strict : activeTheme.gradients.background);

    // Graph Colors
    root.style.setProperty('--color-graph-bars', activeTheme.graphBars);
    root.style.setProperty('--color-graph-trend', activeTheme.graphTrend);
    
    // Block Page Variables
    root.style.setProperty('--color-block-glow', activeTheme.blockGlow);
    
    // Darken UI slightly in strict mode
    if (isStrict) {
      root.style.setProperty('--ui-opacity', '0.8');
    } else {
      root.style.setProperty('--ui-opacity', '1');
    }
  }, [theme, settings.strictMode, isLocked, state]);

  // Persistence Sync
  useEffect(() => {
    if (!isLoaded) return;
    const syncData = async () => {
      // Only sync UI-specific state that isn't managed solely by background
      // state and session are managed by background, but we sync them here for local dev fallback
      await storage.set({ state, session, rewardEndTime, cooldownEndTime, tasks, stats, settings, theme, blockedSites });
    };
    syncData();
  }, [state, session, rewardEndTime, cooldownEndTime, tasks, stats, settings, theme, blockedSites, isLoaded]);

  // Main State Machine Logic
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();

      switch (state) {
        case AppState.TIMER_ACTIVE:
        case AppState.TASK_ACTIVE:
        case AppState.STRICT_LOCK:
          if (session) {
            const remaining = Math.max(0, Math.floor((session.endTime - now) / 1000));
            setTimeLeft(remaining);
            if (remaining === 0) completeSession();
          }
          break;
        case AppState.REWARD_ACTIVE:
          if (rewardEndTime) {
            const remaining = Math.max(0, Math.floor((rewardEndTime - now) / 1000));
            setTimeLeft(remaining);
            if (remaining === 0) transitionToIdle();
          }
          break;
        case AppState.COOLDOWN_ACTIVE:
          if (cooldownEndTime) {
            const remaining = Math.max(0, Math.floor((cooldownEndTime - now) / 1000));
            setTimeLeft(remaining);
            if (remaining === 0) transitionToIdle();
          }
          break;
        case AppState.TRANSITIONING:
          if (transitionEndTime) {
            const remaining = Math.max(0, Math.floor((transitionEndTime - now) / 1000));
            setTimeLeft(remaining);
            if (remaining === 0) startRewardSession();
          }
          break;
        case AppState.IDLE:
          setTimeLeft(selectedDuration * 60);
          break;
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [state, session, rewardEndTime, cooldownEndTime, transitionEndTime, selectedDuration]);

  // Friction Logic
  useEffect(() => {
    let interval: any;
    if (showFriction && frictionTime > 0) {
      interval = setInterval(() => setFrictionTime(prev => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [showFriction, frictionTime]);

  // Hold Logic
  useEffect(() => {
    let interval: any;
    const requiredWait = settings.strictMode ? 0 : 15;
    if (isHolding && frictionTime <= (15 - requiredWait)) {
      interval = setInterval(() => {
        setHoldProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            handleBrokenSession();
            return 100;
          }
          return prev + 1;
        });
      }, 100); // 10 seconds total
    } else {
      setHoldProgress(0);
    }
    return () => clearInterval(interval);
  }, [isHolding, frictionTime, settings.strictMode]);

  const handleStartSession = async () => {
    if (mode === 'TASK' && tasks.filter(t => !t.completed).length === 0) {
      alert("Cannot start Task Mode with zero tasks.");
      return;
    }

    const duration = selectedDuration;
    const startTime = Date.now();
    const endTime = startTime + duration * 60000;
    
    // Notify Background
    const response = await sendMessage({
      type: 'START_SESSION',
      duration,
      mode,
      tasks
    });

    if (response?.success) {
      setSession({ endTime, duration, mode, startTime });
      setState(mode === 'TASK' ? AppState.TASK_ACTIVE : AppState.TIMER_ACTIVE);
      setShowFriction(false);
    } else {
      alert(response?.error || "Failed to start session.");
    }
  };

  const completeSession = useCallback(async () => {
    if (!session) return;
    
    // Notify Background
    await sendMessage({ type: 'COMPLETE_TASKS' });

    const duration = Math.floor((Date.now() - session.startTime) / 60000);
    updateStats(duration);

    setState(AppState.TRANSITIONING);
    setTransitionEndTime(Date.now() + 5000);
    setSession(null);
  }, [session]);

  const startRewardSession = () => {
    setRewardEndTime(Date.now() + settings.rewardWindow * 60000);
    setState(AppState.REWARD_ACTIVE);
    setTransitionEndTime(null);
  };

  const transitionToIdle = () => {
    setState(AppState.IDLE);
    setSession(null);
    setRewardEndTime(null);
    setCooldownEndTime(null);
    setTransitionEndTime(null);
  };

  const handleBrokenSession = async () => {
    // Notify Background
    await sendMessage({ type: 'CANCEL_SESSION' });

    const now = Date.now();
    const newStats = { ...stats };
    newStats.brokenSessionsCount += 1;
    newStats.brokenSessionsLog.push(now);

    // Strict Mode Auto-Enable
    const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
    const recentBroken = newStats.brokenSessionsLog.filter(t => t > sevenDaysAgo);
    if (recentBroken.length >= 3) {
      setSettings(prev => ({ ...prev, strictMode: true }));
    }

    // Cooldown
    const cooldownMins = settings.cooldownBase + (newStats.brokenSessionsCount * settings.cooldownMultiplier);
    setCooldownEndTime(now + cooldownMins * 60000);
    setState(AppState.COOLDOWN_ACTIVE);
    setStats(newStats);
    setSession(null);
    setShowFriction(false);
    setFrictionTime(15);
  };

  const updateStats = (minutes: number) => {
    const now = new Date();
    const dateKey = now.toLocaleDateString('en-CA');
    const newStats = { ...stats };

    newStats.totalFocusMinutes += minutes;
    newStats.dailyLog[dateKey] = (newStats.dailyLog[dateKey] || 0) + minutes;

    // Streak logic
    if (newStats.dailyLog[dateKey] >= settings.minFocusForStreak && newStats.lastStreakDate !== dateKey) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = yesterday.toLocaleDateString('en-CA');
      
      if (newStats.lastStreakDate === yesterdayKey) {
        newStats.streak += 1;
      } else {
        newStats.streak = 1;
      }
      newStats.longestStreak = Math.max(newStats.streak, newStats.longestStreak);
      newStats.lastStreakDate = dateKey;
    }
    setStats(newStats);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const addTask = () => {
    if (!newTaskTitle.trim()) return;
    const newTask: Task = {
      id: Date.now().toString(),
      title: newTaskTitle,
      completed: false
    };
    setTasks([...tasks, newTask]);
    setNewTaskTitle('');
  };

  const toggleTask = (id: string) => {
    if (settings.strictMode && (state === AppState.TASK_ACTIVE || state === AppState.TIMER_ACTIVE)) return;
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const removeTask = (id: string) => {
    if (settings.strictMode && (state === AppState.TASK_ACTIVE || state === AppState.TIMER_ACTIVE)) return;
    setTasks(tasks.filter(t => t.id !== id));
  };

  const addBlockedSite = () => {
    if (!newSite.trim()) return;
    if (blockedSites.includes(newSite.trim())) return;
    setBlockedSites([...blockedSites, newSite.trim()]);
    setNewSite('');
  };

  const removeBlockedSite = (site: string) => {
    if (settings.strictMode && isLocked) return;
    setBlockedSites(blockedSites.filter(s => s !== site));
  };

  const themeOptions: { id: Theme; label: string; color: string }[] = [
    { id: 'neonViolet', label: 'Violet', color: '#FF5A57' },
    { id: 'candyLight', label: 'Candy', color: '#F859B5' },
    { id: 'cyberLime', label: 'Cyber', color: '#4734DD' },
    { id: 'forestEmber', label: 'Forest', color: '#FF812B' },
  ];


  const handleAbortClick = () => {
    setFrictionTime(settings.strictMode ? 0 : 15);
    setShowFriction(true);
  };

  return (
    <div className="h-[600px] w-[450px] transition-all duration-500 flex flex-col relative overflow-hidden" style={{ background: 'var(--background-gradient)', color: 'var(--color-text-primary)', opacity: 'var(--ui-opacity)' }}>
      {/* Fixed Header */}
      <header className="w-full flex flex-col items-center p-4 pb-2 shrink-0 z-10 bg-black/10 backdrop-blur-md border-b border-white/5">
        <div className="w-full flex justify-between items-center mb-4">
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2">
            <Lock className="text-[var(--color-accent)]" size={18} />
            <h1 className="text-lg font-quantico font-bold tracking-[0.15em]">DEEPLOCK</h1>
          </motion.div>

          <div className="flex gap-2">
            {themeOptions.map(t => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`w-5 h-5 rounded-full border-2 transition-all ${theme === t.id ? 'border-white scale-110' : 'border-transparent opacity-40 hover:opacity-100'}`}
                style={{ backgroundColor: t.color }}
                title={t.label}
              />
            ))}
          </div>
        </div>
        
        <nav className="w-full flex justify-between gap-1 bg-white/5 p-1 rounded-xl backdrop-blur-md border border-white/10">
          {[
            { id: 'focus', icon: Timer, label: 'Focus' },
            { id: 'tasks', icon: CheckSquare, label: 'Tasks' },
            { id: 'stats', icon: BarChart2, label: 'Stats' },
            { id: 'settings', icon: Settings, label: 'Settings' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as Tab)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-all ${
                activeTab === tab.id ? 'bg-[var(--color-accent)] text-[var(--color-bg)] shadow-lg shadow-[var(--color-accent)]/20' : 'opacity-40 hover:opacity-100 hover:bg-white/5'
              }`}
            >
              <tab.icon size={12} />
              <span className="text-[7px] uppercase tracking-[0.05em] font-quantico font-bold">{tab.label}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 pb-20">
        <AnimatePresence mode="wait">
          {activeTab === 'focus' && (
            <motion.section key="focus" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} className="flex flex-col items-center justify-center w-full min-h-full py-4">
              {state === AppState.IDLE ? (
                <div className="flex flex-col items-center w-full justify-center flex-grow">
                  {isEditingTimer ? (
                    <input
                      type="number"
                      value={tempDuration}
                      onChange={(e) => setTempDuration(e.target.value)}
                      onBlur={() => {
                        const val = parseInt(tempDuration);
                        if (!isNaN(val) && val > 0) setSelectedDuration(val);
                        setIsEditingTimer(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = parseInt(tempDuration);
                          if (!isNaN(val) && val > 0) setSelectedDuration(val);
                          setIsEditingTimer(false);
                        }
                      }}
                      autoFocus
                      className="text-8xl font-numeric font-bold mb-6 tracking-tighter bg-transparent border-none outline-none text-center w-full text-[var(--color-text-primary)]"
                    />
                  ) : (
                    <div 
                      onClick={() => {
                        setTempDuration(selectedDuration.toString());
                        setIsEditingTimer(true);
                      }}
                      className="text-8xl font-numeric font-bold mb-6 tracking-tighter drop-shadow-[0_0_20px_rgba(255,255,255,0.1)] text-center cursor-pointer hover:opacity-80 transition-opacity"
                    >
                      {formatTime(selectedDuration * 60)}
                    </div>
                  )}
                  
                  <div className="flex gap-2 mb-6">
                    <button onClick={() => setMode('TIMER')} className={`px-5 py-1.5 rounded-xl border font-quantico font-bold text-[8px] tracking-[0.15em] transition-all ${mode === 'TIMER' ? 'bg-[var(--color-accent)] text-[var(--color-bg)] border-[var(--color-accent)]' : 'border-white/20 opacity-50'}`}>TIMER</button>
                    <button onClick={() => setMode('TASK')} className={`px-5 py-1.5 rounded-xl border font-quantico font-bold text-[8px] tracking-[0.15em] transition-all ${mode === 'TASK' ? 'bg-[var(--color-accent)] text-[var(--color-bg)] border-[var(--color-accent)]' : 'border-white/20 opacity-50'}`}>TASK</button>
                  </div>

                  <div className="flex gap-2 mb-8">
                    {[25, 45, 90].map(mins => (
                      <button key={mins} onClick={() => setSelectedDuration(mins)} className={`w-14 h-14 rounded-xl border flex items-center justify-center transition-all font-numeric text-base ${selectedDuration === mins ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent)]/10' : 'border-white/10 opacity-50 hover:opacity-100'}`}>
                        {mins}
                      </button>
                    ))}
                  </div>

                  <button onClick={handleStartSession} className="btn-primary w-full max-w-[280px] text-sm py-3.5">INITIATE LOCKDOWN</button>
                </div>
              ) : state === AppState.TIMER_ACTIVE || state === AppState.TASK_ACTIVE ? (
                <div className="flex flex-col items-center w-full justify-center flex-grow">
                  <motion.div animate={{ scale: [1, 1.01, 1], opacity: [0.9, 1, 0.9] }} transition={{ duration: 4, repeat: Infinity }} className="text-8xl font-numeric font-bold mb-2 tracking-tighter text-[var(--color-accent)] drop-shadow-[0_0_40px_var(--color-accent)] text-center">
                    {formatTime(timeLeft)}
                  </motion.div>
                  <p className="opacity-50 mb-8 uppercase tracking-[0.4em] font-quantico font-bold text-[8px]">Deep Session Active</p>
                  
                  {state === AppState.TASK_ACTIVE && (
                    <div className="w-full max-w-[300px] glass-card p-5 mb-8">
                      <div className="flex justify-between mb-2">
                        <span className="text-[8px] uppercase opacity-50 font-quantico font-bold tracking-[0.15em]">Tasks Progress</span>
                        <span className="text-xs text-[var(--color-accent)] font-numeric">
                          {tasks.filter(t => t.completed).length}/{tasks.length}
                        </span>
                      </div>
                      <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-[var(--color-accent)] transition-all duration-500 shadow-[0_0_8px_var(--color-accent)]" style={{ width: `${(tasks.filter(t => t.completed).length / (tasks.length || 1)) * 100}%` }} />
                      </div>
                      {tasks.filter(t => t.completed).length === tasks.length && tasks.length > 0 && (
                        <button onClick={completeSession} className="mt-4 w-full py-2 bg-[var(--color-accent)] text-[var(--color-bg)] rounded-lg font-bold text-[9px] uppercase tracking-widest">Complete Session</button>
                      )}
                    </div>
                  )}

                  <button onClick={handleAbortClick} className="btn-secondary w-full max-w-[280px] flex items-center justify-center gap-2 py-2.5">
                    <Unlock size={12} /> ABORT MISSION
                  </button>
                </div>
              ) : state === AppState.REWARD_ACTIVE ? (
                <div className="flex flex-col items-center w-full justify-center flex-grow">
                  <div className="text-8xl font-numeric font-bold mb-2 tracking-tighter text-[var(--color-accent)] text-center">
                    {formatTime(timeLeft)}
                  </div>
                  <p className="text-[var(--color-accent)] mb-8 uppercase tracking-[0.4em] font-quantico font-bold text-[8px]">Reward Window Open</p>
                  <p className="max-w-[280px] text-center opacity-60 leading-relaxed text-xs">Neural pathways recharged. Distractions are temporarily unlocked.</p>
                </div>
              ) : state === AppState.TRANSITIONING ? (
                <div className="flex flex-col items-center w-full justify-center flex-grow">
                  <div className="text-7xl font-numeric font-bold mb-2 tracking-tighter text-[var(--color-accent)] text-center">BREATHE</div>
                  <p className="text-[var(--color-accent)] mb-8 uppercase tracking-[0.4em] font-quantico font-bold text-[8px]">Transitioning...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center w-full justify-center flex-grow">
                  <div className="text-8xl font-numeric font-bold mb-2 tracking-tighter text-red-500 text-center">
                    {formatTime(timeLeft)}
                  </div>
                  <p className="text-red-500 mb-8 uppercase tracking-[0.4em] font-quantico font-bold text-[8px]">Cooldown Active</p>
                  <p className="max-w-[280px] text-center opacity-60 leading-relaxed text-xs">Session aborted prematurely. Neural recalibration required.</p>
                </div>
              )}
            </motion.section>
          )}

          {activeTab === 'tasks' && (
            <motion.section key="tasks" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="w-full py-2">
              <div className="glass-card p-4">
                <div className="flex gap-2 mb-4">
                  <input 
                    type="text" 
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    disabled={settings.strictMode && isLocked}
                    placeholder="Focus objective..."
                    className="flex-grow bg-white/5 border border-white/10 rounded-lg px-3 py-2 focus:outline-none focus:border-[var(--color-accent)] transition-all placeholder:opacity-30 disabled:opacity-30 text-xs"
                    style={{ color: 'var(--color-text-primary)' }}
                  />
                  <button onClick={addTask} disabled={settings.strictMode && isLocked} className="bg-[var(--color-accent)] text-[var(--color-bg)] p-2 rounded-lg shadow-lg shadow-[var(--color-accent)]/20 disabled:opacity-30">
                    <Plus size={18} />
                  </button>
                </div>

                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                  {tasks.map(task => (
                    <div key={task.id} className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/5 group hover:border-white/20 transition-all">
                      <button 
                        onClick={() => toggleTask(task.id)}
                        disabled={settings.strictMode && isLocked}
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all disabled:opacity-30 ${task.completed ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-[var(--color-bg)]' : 'border-white/20'}`}
                      >
                        {task.completed && <CheckSquare size={10} />}
                      </button>
                      <span className={`flex-grow text-xs ${task.completed ? 'line-through opacity-30' : ''}`}>{task.title}</span>
                      <button onClick={() => removeTask(task.id)} disabled={settings.strictMode && isLocked} className="opacity-0 group-hover:opacity-50 hover:!opacity-100 text-red-400 transition-all disabled:hidden">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  {tasks.length === 0 && (
                    <div className="text-center py-10 opacity-30 text-[10px] uppercase tracking-widest">No objectives set</div>
                  )}
                </div>
              </div>
            </motion.section>
          )}

          {activeTab === 'stats' && (
            <motion.section key="stats" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="w-full space-y-3 py-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="glass-card p-3 flex flex-col items-center">
                  <Flame className="text-orange-400 mb-1" size={20} />
                  <span className="text-xl font-numeric font-bold">{stats.streak}</span>
                  <span className="text-[7px] uppercase opacity-50 tracking-[0.1em] font-quantico font-bold">Streak</span>
                </div>
                <div className="glass-card p-3 flex flex-col items-center">
                  <Clock className="text-[var(--color-accent)] mb-1" size={20} />
                  <span className="text-xl font-numeric font-bold">{(stats.totalFocusMinutes / 60).toFixed(1)}</span>
                  <span className="text-[7px] uppercase opacity-50 tracking-[0.1em] font-quantico font-bold">Hours</span>
                </div>
                <div className="glass-card p-3 flex flex-col items-center">
                  <TrendingUp className="text-green-400 mb-1" size={20} />
                  <span className="text-xl font-numeric font-bold">{stats.longestStreak}</span>
                  <span className="text-[7px] uppercase opacity-50 tracking-[0.1em] font-quantico font-bold">Best</span>
                </div>
              </div>

              <div className="glass-card p-4">
                <h3 className="text-[8px] uppercase tracking-[0.15em] mb-4 opacity-50 font-quantico font-bold">Weekly Trend</h3>
                <div className="h-[160px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={Object.entries(stats.dailyLog).map(([day, min]) => ({ day: day.split('-').slice(1).join('/'), minutes: min })).slice(-7)}>
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-text-primary)', opacity: 0.5, fontSize: 7, fontFamily: 'Michroma' }} />
                      <Tooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{ backgroundColor: 'var(--color-bg)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', fontFamily: 'Quantico', fontSize: '9px' }} itemStyle={{ color: 'var(--color-accent)' }} />
                      <Bar dataKey="minutes" fill="var(--color-graph-bars)" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.section>
          )}

          {activeTab === 'settings' && (
            <motion.section key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full space-y-3 py-2">
              <div className="glass-card p-5 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm mb-0.5">Strict Mode</h4>
                    <p className="text-[10px] opacity-50">No aborts while locked.</p>
                  </div>
                  <button onClick={() => setSettings({ ...settings, strictMode: !settings.strictMode })} className={`w-10 h-6 rounded-full relative p-1 transition-all ${settings.strictMode ? 'bg-[var(--color-accent)]' : 'bg-white/10'}`}>
                    <div className={`w-4 h-4 bg-white rounded-full transition-all ${settings.strictMode ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm mb-0.5">Reward Window</h4>
                    <p className="text-[10px] opacity-50">Neural recovery time.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="number" value={settings.rewardWindow} onChange={(e) => setSettings({ ...settings, rewardWindow: parseInt(e.target.value) })} className="w-12 bg-white/5 border border-white/10 rounded-lg p-1.5 text-center font-numeric text-sm" />
                    <span className="text-[7px] opacity-50 font-quantico font-bold tracking-[0.05em]">MIN</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h4 className="font-bold text-sm mb-3">Blocked Sites</h4>
                  <div className="flex gap-2 mb-3">
                    <input 
                      type="text" 
                      value={newSite}
                      onChange={(e) => setNewSite(e.target.value)}
                      disabled={settings.strictMode && isLocked}
                      placeholder="e.g. x.com"
                      className="flex-grow bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 focus:outline-none focus:border-[var(--color-accent)] disabled:opacity-30 text-xs"
                      style={{ color: 'var(--color-text-primary)' }}
                    />
                    <button onClick={addBlockedSite} disabled={settings.strictMode && isLocked} className="bg-[var(--color-accent)] text-[var(--color-bg)] px-3 rounded-lg font-bold text-[10px] disabled:opacity-30">
                      ADD
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                    {blockedSites.length > 0 ? (
                      blockedSites.map(site => (
                        <div key={site} className="flex justify-between items-center p-2 bg-white/5 rounded-lg border border-white/5">
                          <span className="text-[10px]">{site}</span>
                          <button onClick={() => removeBlockedSite(site)} disabled={settings.strictMode && isLocked} className="text-red-400 opacity-50 hover:opacity-100 disabled:hidden">
                            <X size={12} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4 opacity-30 text-[10px] uppercase tracking-widest">No sites blocked</div>
                    )}
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Friction Overlay */}
      <AnimatePresence>
        {showFriction && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-[var(--color-bg)]/98 backdrop-blur-2xl flex items-center justify-center p-8">
            <div className="w-full text-center">
              <AlertTriangle size={48} className="mx-auto text-[var(--color-accent)] mb-6" />
              <h2 className="text-xl font-quantico font-bold mb-4 leading-tight uppercase tracking-widest text-[var(--color-accent)]">Distraction Detected</h2>
              <p className="opacity-60 mb-8 text-[10px] leading-relaxed px-4 uppercase tracking-[0.2em]">Neural pathways are currently optimized for deep work. Aborting will reset your streak and trigger a cooldown.</p>
              
              <div className="text-6xl font-numeric font-bold mb-10 text-[var(--color-accent)] drop-shadow-[0_0_20px_var(--color-accent)]">
                {frictionTime > (15 - (settings.strictMode ? 0 : 15)) ? frictionTime : 'READY'}
              </div>

              <div className="space-y-4 px-6">
                <button
                  onMouseDown={() => frictionTime <= (15 - (settings.strictMode ? 0 : 15)) && setIsHolding(true)}
                  onMouseUp={() => setIsHolding(false)}
                  onMouseLeave={() => setIsHolding(false)}
                  disabled={frictionTime > (15 - (settings.strictMode ? 0 : 15))}
                  className={`w-full py-4 rounded-2xl border-2 transition-all relative overflow-hidden font-quantico font-bold text-[10px] tracking-[0.3em] ${frictionTime > (15 - (settings.strictMode ? 0 : 15)) ? 'border-white/10 opacity-30 cursor-not-allowed' : 'border-red-500/50 text-red-500 hover:bg-red-500/10'}`}
                >
                  {isHolding ? 'HOLDING...' : frictionTime > (15 - (settings.strictMode ? 0 : 15)) ? `WAIT ${frictionTime}s` : 'HOLD TO ABORT'}
                  {isHolding && (
                    <motion.div initial={{ width: 0 }} animate={{ width: `${holdProgress}%` }} className="absolute bottom-0 left-0 h-1.5 bg-red-500 shadow-[0_0_10px_var(--color-accent)]" />
                  )}
                </button>
                
                <button onClick={() => setShowFriction(false)} className="w-full py-2 text-[var(--color-accent)] uppercase tracking-[0.5em] text-[10px] font-bold font-quantico opacity-60 hover:opacity-100 transition-opacity">Stay Locked In</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Footer */}
      <footer className="shrink-0 w-full py-3 px-4 border-t border-white/5 bg-black/40 backdrop-blur-md flex justify-center z-10">
        <span className="text-[7px] uppercase tracking-[0.5em] opacity-30 font-quantico font-bold">DeepLock Protocol v2.0.0 // Neural Sync Active</span>
      </footer>
    </div>
  );
}

