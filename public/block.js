/**
 * DeepLock Block Page Logic
 */

const QUOTES = [
  "You chose to focus. Stay locked in.",
  "The pain of discipline is far less than the pain of regret.",
  "Deep work is the superpower of the 21st century.",
  "Your future self is watching you right now.",
  "Distraction is the enemy of greatness."
];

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
  // Set random quote
  document.getElementById('motivational-quote').textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];

  // Apply theme
  const themeName = localStorage.getItem('deeplock_theme') ? JSON.parse(localStorage.getItem('deeplock_theme')) : 'midnightFocus';
  const activeTheme = THEMES[themeName] || THEMES.midnightFocus;
  const root = document.documentElement;
  root.style.setProperty('--color-bg', activeTheme.bg);
  root.style.setProperty('--color-surface', activeTheme.surface);
  root.style.setProperty('--color-accent', activeTheme.accent);
  root.style.setProperty('--color-text-primary', activeTheme.textPrimary);
  root.style.setProperty('--color-text-secondary', activeTheme.textSecondary);
  root.style.setProperty('--color-block-glow', activeTheme.blockGlow);

  // Apply background gradient
  root.style.setProperty('--background-gradient', activeTheme.gradients.background);
  document.body.style.background = activeTheme.gradients.background;
  document.body.style.backgroundAttachment = 'fixed';

  updateTimer();
  setInterval(updateTimer, 1000);
});

function updateTimer() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (data) => {
    const { state, session, cooldownEndTime, settings } = data;
    const timerEl = document.getElementById('block-timer');
    const taskInfo = document.getElementById('task-info');

    // Get active theme again to ensure we have gradients
    const themeName = localStorage.getItem('deeplock_theme') ? JSON.parse(localStorage.getItem('deeplock_theme')) : 'midnightFocus';
    const activeTheme = THEMES[themeName] || THEMES.midnightFocus;

    if (state === 'TIMER_ACTIVE' || state === 'TASK_ACTIVE' || state === 'STRICT_LOCK') {
      const isStrict = settings?.strictMode;
      document.body.style.background = isStrict ? activeTheme.gradients.strict : activeTheme.gradients.background;
      document.body.style.backgroundAttachment = 'fixed';

      if (session) {
        const remaining = Math.max(0, Math.floor((session.endTime - Date.now()) / 1000));
        timerEl.textContent = formatTime(remaining);

        if (session.mode === 'TASK' && Array.isArray(session.tasks)) {
          taskInfo.classList.remove('hidden');

          const completedCount = session.tasks.filter(t => t.completed).length;
          document.getElementById('tasks-left').textContent =
            session.tasks.length - completedCount;

        } else {
          taskInfo.classList.add('hidden');
        }
      }
    } else if (state === 'COOLDOWN_ACTIVE') {
      document.body.style.background = activeTheme.gradients.cooldown;
      document.body.style.backgroundAttachment = 'fixed';
      const remaining = Math.max(0, Math.floor((cooldownEndTime - Date.now()) / 1000));
      timerEl.textContent = formatTime(remaining);
      timerEl.style.color = 'var(--color-accent)';
      taskInfo.classList.add('hidden');
      document.querySelector('.quote').textContent = "Cooldown active. Neural recalibration in progress.";
    } else if (state === 'TRANSITIONING') {
      timerEl.textContent = "BREATHE";
      taskInfo.classList.add('hidden');
    } else {
      // If idle or reward, site should not be blocked. Redirect back if we are here.
      window.history.back();
    }
  });
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
