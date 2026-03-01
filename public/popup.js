/**
 * DeepLock Popup Logic
 */

let currentMode = 'TIMER';
let selectedDuration = 45;
let sessionInterval;
let frictionInterval;

const THEMES = {
  midnightFocus: {
    name: 'Midnight',
    bg: '#0F1722',
    surface: '#1A2A38',
    accent: '#FF5C8D',
    strictAccent: '#B83264',
    textPrimary: '#F2E9E4',
    textSecondary: '#8FA3B0',
    btnText: '#0F1722',
    blockGlow: '#FF5C8D',
    gradients: {
      background: 'linear-gradient(145deg, #0F1722 0%, #1A2A38 40%, #2A1F3D 100%)',
      strict: 'radial-gradient(circle at 50% 40%, rgba(255,92,141,0.35), #0F1722 70%)',
      cooldown: 'linear-gradient(180deg, #1A2A38 0%, #243B4A 100%)'
    }
  },
  springDiscipline: {
    name: 'Neon',
    bg: '#071A2B',
    surface: '#0F2F4A',
    accent: '#C6FF00',
    strictAccent: '#00E676',
    textPrimary: '#F4FFE8',
    textSecondary: '#7ED957',
    btnText: '#071A2B',
    blockGlow: '#C6FF00',
    gradients: {
      background: 'linear-gradient(160deg, #071A2B 0%, #0F2F4A 60%, #123B2F 100%)',
      strict: 'radial-gradient(circle at 50% 40%, rgba(198,255,0,0.35), #071A2B 70%)',
      cooldown: 'linear-gradient(180deg, #0F2F4A 0%, #143D35 100%)'
    }
  },
  mindfulGradient: {
    name: 'Mindful',
    bg: '#1F2937',
    surface: '#263A4A',
    accent: '#EFBF4D',
    strictAccent: '#4FB3B3',
    textPrimary: '#F4F1EA',
    textSecondary: '#8ECACA',
    btnText: '#1F2937',
    blockGlow: '#EFBF4D',
    gradients: {
      background: 'linear-gradient(160deg, #1F2937 0%, #263A4A 50%, #1B3A40 100%)',
      strict: 'radial-gradient(circle at 50% 40%, rgba(239,191,77,0.35), #1F2937 70%)',
      cooldown: 'linear-gradient(180deg, #263A4A 0%, #2E4E5A 100%)'
    }
  },
  warmFocus: {
    name: 'Warm Dune',
    bg: '#E8E1D5',
    surface: '#D9CBB6',
    accent: '#F0944D',
    strictAccent: '#A64B2A',
    textPrimary: '#3E2C23',
    textSecondary: '#8C6F5A',
    btnText: '#3E2C23',
    blockGlow: '#F0944D',
    gradients: {
      background: 'linear-gradient(160deg, #E8E1D5 0%, #D9CBB6 50%, #EAD7C3 100%)',
      strict: 'radial-gradient(circle at 50% 40%, rgba(240,148,77,0.4), #E8E1D5 75%)',
      cooldown: 'linear-gradient(180deg, #EAD7C3 0%, #D9CBB6 100%)'
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initFocusTab();
  initTasksTab();
  initSettingsTab();
  refreshState();
  refreshTheme();
  
  // Refresh state every second to keep timer in sync
  setInterval(refreshState, 1000);
  // Also refresh theme in case it changed
  setInterval(refreshTheme, 2000);
});

function refreshTheme() {
  chrome.storage.local.get(['theme', 'settings', 'state'], (data) => {
    const themeName = data.theme || 'midnightFocus';
    const activeTheme = THEMES[themeName] || THEMES.midnightFocus;
    const root = document.documentElement;
    
    const isLocked = ['TIMER_ACTIVE', 'TASK_ACTIVE', 'STRICT_LOCK', 'TRANSITIONING', 'COOLDOWN_ACTIVE'].includes(data.state);
    const isStrict = data.settings?.strictMode && isLocked;
    
    root.style.setProperty('--color-bg', activeTheme.bg);
    root.style.setProperty('--color-surface', activeTheme.surface);
    root.style.setProperty('--color-accent', isStrict ? activeTheme.strictAccent : activeTheme.accent);
    root.style.setProperty('--color-text-primary', activeTheme.textPrimary);
    root.style.setProperty('--color-text-secondary', activeTheme.textSecondary);
    root.style.setProperty('--ui-opacity', isStrict ? '0.8' : '1');
    
    // Apply background gradient
    let currentGradient = activeTheme.gradients.background;
    if (isStrict || data.state === 'TIMER_ACTIVE' || data.state === 'TASK_ACTIVE') {
      currentGradient = activeTheme.gradients.strict;
    } else if (data.state === 'COOLDOWN_ACTIVE') {
      currentGradient = activeTheme.gradients.cooldown;
    }
    root.style.setProperty('--background-gradient', currentGradient);
    document.body.style.background = currentGradient;
    document.body.style.backgroundAttachment = 'fixed';
  });
}

function initTabs() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const panes = document.querySelectorAll('.tab-pane');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      navBtns.forEach(b => b.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(tab).classList.add('active');

      if (tab === 'stats') {
        renderCharts();
      }
    });
  });
}

function initFocusTab() {
  const modeBtns = document.querySelectorAll('.mode-btn');
  const presetBtns = document.querySelectorAll('.preset-btn');
  const startBtn = document.getElementById('start-btn');
  const cancelBtn = document.getElementById('cancel-btn');
  const completeBtn = document.getElementById('complete-tasks-btn');

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
    });
  });

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      presetBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDuration = parseInt(btn.dataset.mins);
      updateTimerDisplay(selectedDuration * 60);
    });
  });

  startBtn.addEventListener('click', () => {
    const taskElements = document.querySelectorAll('.task-item');
    const tasks = Array.from(taskElements).map((el, i) => ({
      id: i.toString(),
      title: el.querySelector('span').textContent,
      completed: el.querySelector('input').checked
    }));

    chrome.runtime.sendMessage({
      type: 'START_SESSION',
      duration: selectedDuration,
      mode: currentMode,
      tasks: tasks
    }, (response) => {
      if (response.success) {
        refreshState();
      } else {
        alert(response.error || "Failed to start session.");
      }
    });
  });

  cancelBtn.addEventListener('click', () => {
    chrome.storage.local.get(['settings', 'state'], (data) => {
      if (data.settings?.strictMode) {
        showFrictionOverlay(true);
      } else {
        showFrictionOverlay(false);
      }
    });
  });

  if (completeBtn) {
    completeBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'COMPLETE_TASKS' }, () => {
        refreshState();
      });
    });
  }
}

function refreshState() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (data) => {
    const { state, session, rewardEndTime, cooldownEndTime, stats, settings } = data;

    const idleView = document.getElementById('idle-view');
    const activeView = document.getElementById('active-view');
    const rewardView = document.getElementById('reward-view');
    const cooldownView = document.getElementById('cooldown-view');
    const transitioningView = document.getElementById('transitioning-view');

    // Hide all first
    [idleView, activeView, rewardView, cooldownView, transitioningView].forEach(v => v?.classList.add('hidden'));

    if (state === 'TIMER_ACTIVE' || state === 'TASK_ACTIVE' || state === 'STRICT_LOCK') {
      activeView.classList.remove('hidden');
      const remaining = Math.max(0, Math.floor((session.endTime - Date.now()) / 1000));
      document.getElementById('active-timer').textContent = formatTime(remaining);
      
      if (session.mode === 'TASK') {
        document.getElementById('task-progress').classList.remove('hidden');
        const completedCount = session.tasks.filter(t => t.completed).length;
        document.getElementById('task-count').textContent = `${completedCount}/${session.tasks.length}`;
        
        const completeBtn = document.getElementById('complete-tasks-btn');
        if (completeBtn) {
          if (completedCount === session.tasks.length && session.tasks.length > 0) {
            completeBtn.classList.remove('hidden');
          } else {
            completeBtn.classList.add('hidden');
          }
        }
      } else {
        document.getElementById('task-progress').classList.add('hidden');
      }
    } else if (state === 'REWARD_ACTIVE') {
      rewardView.classList.remove('hidden');
      const remaining = Math.max(0, Math.floor((rewardEndTime - Date.now()) / 1000));
      document.getElementById('reward-timer').textContent = formatTime(remaining);
    } else if (state === 'COOLDOWN_ACTIVE') {
      cooldownView.classList.remove('hidden');
      const remaining = Math.max(0, Math.floor((cooldownEndTime - Date.now()) / 1000));
      document.getElementById('cooldown-timer').textContent = formatTime(remaining);
    } else if (state === 'TRANSITIONING') {
      transitioningView.classList.remove('hidden');
    } else {
      idleView.classList.remove('hidden');
      updateTimerDisplay(selectedDuration * 60);
    }

    // Strict Mode Enforcement
    const isLocked = ['TIMER_ACTIVE', 'TASK_ACTIVE', 'STRICT_LOCK', 'TRANSITIONING', 'COOLDOWN_ACTIVE'].includes(state);
    const isStrict = settings?.strictMode;

    // Disable edits if locked or in strict mode
    const taskInput = document.getElementById('task-title');
    const addTaskBtn = document.getElementById('add-task-btn');
    const siteInput = document.getElementById('new-site');
    const addSiteBtn = document.getElementById('add-site-btn');

    if (taskInput) taskInput.disabled = isLocked && isStrict;
    if (addTaskBtn) addTaskBtn.disabled = isLocked && isStrict;
    if (siteInput) siteInput.disabled = isLocked && isStrict;
    if (addSiteBtn) addSiteBtn.disabled = isLocked && isStrict;

    document.querySelectorAll('.remove-site').forEach(btn => {
      btn.style.pointerEvents = (isLocked && isStrict) ? 'none' : 'auto';
      btn.style.opacity = (isLocked && isStrict) ? '0.3' : '1';
    });

    // Update stats values
    if (stats) {
      document.getElementById('streak-val').textContent = `🔥 ${stats.streak}`;
      document.getElementById('total-hours').textContent = (stats.totalFocusMinutes / 60).toFixed(1);
    }
  });
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function updateTimerDisplay(seconds) {
  const display = document.querySelector('.timer-display');
  if (display) display.textContent = formatTime(seconds);
}

// Friction Logic
function showFrictionOverlay(isStrict) {
  const overlay = document.getElementById('friction-overlay');
  const timerEl = document.getElementById('friction-timer');
  const confirmBtn = document.getElementById('confirm-cancel-btn');
  const backBtn = document.getElementById('back-to-focus-btn');
  
  overlay.classList.remove('hidden');
  let timeLeft = isStrict ? 0 : 15;
  timerEl.textContent = timeLeft;
  confirmBtn.disabled = timeLeft > 0;
  confirmBtn.textContent = isStrict ? "HOLD TO ABORT (10s)" : (timeLeft > 0 ? `WAIT ${timeLeft}s` : "CONFIRM BREAK");

  if (timeLeft > 0) {
    frictionInterval = setInterval(() => {
      timeLeft--;
      timerEl.textContent = timeLeft;
      if (timeLeft <= 0) {
        clearInterval(frictionInterval);
        confirmBtn.disabled = false;
        confirmBtn.textContent = "CONFIRM BREAK";
      }
    }, 1000);
  }

  backBtn.onclick = () => {
    clearInterval(frictionInterval);
    overlay.classList.add('hidden');
  };

  let holdTimer;
  confirmBtn.onmousedown = () => {
    if (confirmBtn.disabled) return;
    let holdTime = 0;
    const requiredHold = 10;
    confirmBtn.textContent = `HOLDING... (${requiredHold}s)`;
    holdTimer = setInterval(() => {
      holdTime++;
      confirmBtn.textContent = `HOLDING... (${requiredHold - holdTime}s)`;
      if (holdTime >= requiredHold) {
        clearInterval(holdTimer);
        chrome.runtime.sendMessage({ type: 'CANCEL_SESSION' }, () => {
          overlay.classList.add('hidden');
          refreshState();
        });
      }
    }, 1000);
  };

  confirmBtn.onmouseup = () => {
    clearInterval(holdTimer);
    if (!confirmBtn.disabled) confirmBtn.textContent = isStrict ? "HOLD TO ABORT (10s)" : "CONFIRM BREAK";
  };
}

// Tasks Tab
function initTasksTab() {
  const addBtn = document.getElementById('add-task-btn');
  const input = document.getElementById('task-title');
  const list = document.getElementById('task-list');

  addBtn.onclick = () => {
    if (!input.value) return;
    const li = document.createElement('li');
    li.className = 'task-item';
    li.innerHTML = `
      <input type="checkbox">
      <span>${input.value}</span>
    `;
    list.appendChild(li);
    input.value = '';
  };
}

// Settings Tab
function initSettingsTab() {
  const strictToggle = document.getElementById('strict-mode-toggle');
  const rewardInput = document.getElementById('reward-window-input');
  const addSiteBtn = document.getElementById('add-site-btn');
  const newSiteInput = document.getElementById('new-site');
  const siteList = document.getElementById('blocked-sites-list');

  chrome.storage.local.get(['settings', 'blockedSites'], (data) => {
    if (data.settings) {
      strictToggle.checked = data.settings.strictMode;
      rewardInput.value = data.settings.rewardWindow;
    }
    if (data.blockedSites) {
      renderBlockedSites(data.blockedSites);
    }
  });

  strictToggle.onchange = () => {
    updateSettings({ strictMode: strictToggle.checked });
  };

  rewardInput.onchange = () => {
    updateSettings({ rewardWindow: parseInt(rewardInput.value) });
  };

  addSiteBtn.onclick = () => {
    const site = newSiteInput.value.trim();
    if (!site) return;
    chrome.storage.local.get('blockedSites', (data) => {
      const sites = data.blockedSites || [];
      if (!sites.includes(site)) {
        sites.push(site);
        chrome.storage.local.set({ blockedSites: sites }, () => {
          renderBlockedSites(sites);
          newSiteInput.value = '';
        });
      }
    });
  };
}

function renderBlockedSites(sites) {
  const list = document.getElementById('blocked-sites-list');
  list.innerHTML = '';
  sites.forEach(site => {
    const li = document.createElement('li');
    li.className = 'site-item';
    li.innerHTML = `
      <span>${site}</span>
      <span class="remove-site" data-site="${site}">✕</span>
    `;
    list.appendChild(li);
  });

  document.querySelectorAll('.remove-site').forEach(btn => {
    btn.onclick = () => {
      const siteToRemove = btn.dataset.site;
      chrome.storage.local.get('blockedSites', (data) => {
        const sites = data.blockedSites.filter(s => s !== siteToRemove);
        chrome.storage.local.set({ blockedSites: sites }, () => renderBlockedSites(sites));
      });
    };
  });
}

function updateSettings(newSettings) {
  chrome.storage.local.get('settings', (data) => {
    const settings = { ...data.settings, ...newSettings };
    chrome.storage.local.set({ settings });
  });
}
