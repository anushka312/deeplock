/**
 * DeepLock Background Service Worker
 * Manages session state, timers, and blocking rules.
 */

const STATES = {
  IDLE: 'IDLE',
  TASK_ACTIVE: 'TASK_ACTIVE',
  TIMER_ACTIVE: 'TIMER_ACTIVE',
  REWARD_ACTIVE: 'REWARD_ACTIVE',
  COOLDOWN_ACTIVE: 'COOLDOWN_ACTIVE',
  STRICT_LOCK: 'STRICT_LOCK',
  TRANSITIONING: 'TRANSITIONING'
};

const DEFAULT_BLOCKED_SITES = [
  "instagram.com",
  "twitter.com",
  "x.com",
  "reddit.com",
  "tiktok.com",
  "youtube.com"
];

// Initialize storage on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["blockedSites", "stats", "settings", "state"], (result) => {
    if (!result.blockedSites) {
      chrome.storage.local.set({ blockedSites: DEFAULT_BLOCKED_SITES });
    }
    if (!result.state) {
      chrome.storage.local.set({ state: STATES.IDLE });
    }
    if (!result.stats) {
      chrome.storage.local.set({
        stats: {
          totalFocusMinutes: 0,
          dailyLog: {}, // { 'YYYY-MM-DD': minutes }
          streak: 0,
          longestStreak: 0,
          lastStreakDate: null,
          brokenSessionsCount: 0,
          brokenSessionsLog: [] // timestamps
        }
      });
    }
    if (!result.settings) {
      chrome.storage.local.set({
        settings: {
          strictMode: false,
          rewardWindow: 20, // minutes
          cooldownBase: 5, // minutes
          cooldownMultiplier: 2,
          minFocusForStreak: 30 // minutes
        }
      });
    }
  });
});

// Alarm listener for session timers
chrome.alarms.onAlarm.addListener((alarm) => {
  handleAlarm(alarm.name);
});

async function handleAlarm(name) {
  const data = await chrome.storage.local.get(["state", "session", "settings", "stats"]);
  
  if (name === "sessionTimer") {
    if (data.state === STATES.TIMER_ACTIVE || data.state === STATES.TASK_ACTIVE || data.state === STATES.STRICT_LOCK) {
      completeSession();
    }
  } else if (name === "transitionTimer") {
    if (data.state === STATES.TRANSITIONING) {
      startRewardSession(data.settings.rewardWindow);
    }
  } else if (name === "rewardTimer") {
    if (data.state === STATES.REWARD_ACTIVE) {
      transitionToIdle();
    }
  } else if (name === "cooldownTimer") {
    if (data.state === STATES.COOLDOWN_ACTIVE) {
      transitionToIdle();
    }
  }
}

async function completeSession() {
  const data = await chrome.storage.local.get(["session", "stats", "settings"]);
  const session = data.session;
  if (!session) return;

  const duration = Math.floor((Date.now() - session.startTime) / 60000);
  await updateStats(duration);

  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icon128.png',
    title: 'Session Complete!',
    message: 'Focus period ended. 5s transition to reward...',
    priority: 2
  });

  await chrome.storage.local.set({ state: STATES.TRANSITIONING, session: null });
  chrome.alarms.create("transitionTimer", { delayInMinutes: 5 / 60 }); // 5 seconds
  updateBlockingRules();
}

async function updateStats(minutes) {
  const data = await chrome.storage.local.get(["stats", "settings"]);
  const stats = data.stats;
  const now = new Date();
  const dateKey = now.toLocaleDateString('en-CA'); // YYYY-MM-DD local

  stats.totalFocusMinutes += minutes;
  stats.dailyLog[dateKey] = (stats.dailyLog[dateKey] || 0) + minutes;

  // Streak logic
  if (stats.dailyLog[dateKey] >= data.settings.minFocusForStreak && stats.lastStreakDate !== dateKey) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toLocaleDateString('en-CA');
    
    if (stats.lastStreakDate === yesterdayKey) {
      stats.streak += 1;
    } else {
      stats.streak = 1;
    }
    stats.longestStreak = Math.max(stats.streak, stats.longestStreak);
    stats.lastStreakDate = dateKey;
  }

  await chrome.storage.local.set({ stats });
}

async function startRewardSession(minutes) {
  const endTime = Date.now() + minutes * 60000;
  await chrome.storage.local.set({ 
    state: STATES.REWARD_ACTIVE,
    rewardEndTime: endTime
  });
  chrome.alarms.create("rewardTimer", { delayInMinutes: minutes });
  updateBlockingRules();
}

async function transitionToIdle() {
  await chrome.storage.local.set({ state: STATES.IDLE, session: null, rewardEndTime: null, cooldownEndTime: null });
  updateBlockingRules();
}

async function handleBrokenSession() {
  const data = await chrome.storage.local.get(["stats", "settings", "state"]);
  const stats = data.stats;
  const settings = data.settings;

  stats.brokenSessionsCount += 1;
  const now = Date.now();
  stats.brokenSessionsLog.push(now);

  // Check for 3 broken sessions in 7 days
  const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
  const recentBroken = stats.brokenSessionsLog.filter(t => t > sevenDaysAgo);
  if (recentBroken.length >= 3) {
    settings.strictMode = true;
    await chrome.storage.local.set({ settings });
  }

  // Calculate cooldown
  const cooldownMins = settings.cooldownBase + (stats.brokenSessionsCount * settings.cooldownMultiplier);
  const cooldownEndTime = now + (cooldownMins * 60000);

  await chrome.storage.local.set({ 
    stats, 
    state: STATES.COOLDOWN_ACTIVE, 
    cooldownEndTime,
    session: null 
  });

  chrome.alarms.create("cooldownTimer", { delayInMinutes: cooldownMins });
  updateBlockingRules();
}

async function updateBlockingRules() {
  const data = await chrome.storage.local.get(["state", "blockedSites"]);
  const state = data.state || STATES.IDLE;

  // Blocked when: TASK_ACTIVE, TIMER_ACTIVE, STRICT_LOCK, COOLDOWN_ACTIVE, TRANSITIONING
  // Unblocked only when: IDLE, REWARD_ACTIVE
  const shouldBlock = [
    STATES.TASK_ACTIVE, 
    STATES.TIMER_ACTIVE, 
    STATES.STRICT_LOCK, 
    STATES.COOLDOWN_ACTIVE, 
    STATES.TRANSITIONING
  ].includes(state);

  const rules = data.blockedSites.map((site, index) => ({
    id: index + 1,
    priority: 1,
    action: { 
      type: shouldBlock ? "redirect" : "allow", 
      redirect: shouldBlock ? { extensionPath: "/block.html" } : undefined 
    },
    condition: { urlFilter: site, resourceTypes: ["main_frame"] }
  }));

  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map(r => r.id);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: removeRuleIds,
    addRules: rules
  });
}

// Startup recovery
chrome.runtime.onStartup.addListener(async () => {
  const data = await chrome.storage.local.get(["state", "session", "rewardEndTime", "cooldownEndTime"]);
  const now = Date.now();

  if (data.state === STATES.TIMER_ACTIVE || data.state === STATES.TASK_ACTIVE || data.state === STATES.STRICT_LOCK) {
    if (data.session && data.session.endTime < now) {
      completeSession();
    } else if (data.session) {
      const remaining = (data.session.endTime - now) / 60000;
      chrome.alarms.create("sessionTimer", { delayInMinutes: remaining });
    }
  } else if (data.state === STATES.REWARD_ACTIVE) {
    if (data.rewardEndTime < now) {
      transitionToIdle();
    } else {
      const remaining = (data.rewardEndTime - now) / 60000;
      chrome.alarms.create("rewardTimer", { delayInMinutes: remaining });
    }
  } else if (data.state === STATES.COOLDOWN_ACTIVE) {
    if (data.cooldownEndTime < now) {
      transitionToIdle();
    } else {
      const remaining = (data.cooldownEndTime - now) / 60000;
      chrome.alarms.create("cooldownTimer", { delayInMinutes: remaining });
    }
  }
  updateBlockingRules();
});

// Listen for messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "START_SESSION") {
    handleStartSession(request, sendResponse);
    return true;
  }
  if (request.type === "CANCEL_SESSION") {
    chrome.alarms.clear("sessionTimer");
    handleBrokenSession();
    sendResponse({ success: true });
    return true;
  }
  if (request.type === "GET_STATE") {
    chrome.storage.local.get(["state", "session", "rewardEndTime", "cooldownEndTime", "stats", "settings", "blockedSites"], (data) => {
      sendResponse(data);
    });
    return true;
  }
  if (request.type === "COMPLETE_TASKS") {
    chrome.alarms.clear("sessionTimer");
    completeSession();
    sendResponse({ success: true });
    return true;
  }
});

async function handleStartSession(request, sendResponse) {
  const { duration, mode, tasks } = request;
  const data = await chrome.storage.local.get(["state", "settings"]);

  if (data.state !== STATES.IDLE) {
    sendResponse({ success: false, error: "Session already active or in cooldown." });
    return;
  }

  if (mode === 'TASK' && (!tasks || tasks.length === 0)) {
    sendResponse({ success: false, error: "Cannot start Task Mode with zero tasks." });
    return;
  }

  const newState = mode === 'TASK' ? STATES.TASK_ACTIVE : STATES.TIMER_ACTIVE;
  const endTime = Date.now() + duration * 60000;
  
  await chrome.storage.local.set({ 
    state: newState,
    session: { endTime, duration, mode, tasks, startTime: Date.now() } 
  });

  chrome.alarms.create("sessionTimer", { delayInMinutes: duration });
  updateBlockingRules();
  sendResponse({ success: true });
}

