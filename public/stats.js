/**
 * DeepLock Stats Visualization
 */

function renderCharts() {
  chrome.storage.local.get('stats', (data) => {
    const stats = data.stats || { dailyLog: {}, totalFocusMinutes: 0 };
    
    renderStreakChart(stats.dailyLog);
    renderCumulativeChart(stats.totalFocusMinutes);
  });
}

function renderStreakChart(dailyLog) {
  const ctx = document.getElementById('streakChart').getContext('2d');
  const style = getComputedStyle(document.documentElement);
  const accent = style.getPropertyValue('--color-accent').trim() || '#FF5C8D';
  const text = style.getPropertyValue('--color-text-primary').trim() || '#E9D8C8';
  
  // Get last 7 days
  const labels = [];
  const data = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    data.push((dailyLog[key] || 0) / 60);
  }

  if (window.streakChartInstance) window.streakChartInstance.destroy();

  window.streakChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Focus Hours',
        data: data,
        backgroundColor: accent,
        borderRadius: 5
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: text, font: { family: 'Quantico', size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { color: text, font: { family: 'Quantico', size: 10 } }
        }
      }
    }
  });
}

function renderCumulativeChart(totalMinutes) {
  const ctx = document.getElementById('cumulativeChart').getContext('2d');
  const style = getComputedStyle(document.documentElement);
  const accent = style.getPropertyValue('--color-accent').trim() || '#FF5C8D';
  const text = style.getPropertyValue('--color-text-primary').trim() || '#E9D8C8';
  
  // Mocking some growth data for visualization
  const labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
  const data = [totalMinutes * 0.2 / 60, totalMinutes * 0.5 / 60, totalMinutes * 0.8 / 60, totalMinutes / 60];

  if (window.cumulativeChartInstance) window.cumulativeChartInstance.destroy();

  window.cumulativeChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Total Hours',
        data: data,
        borderColor: accent,
        tension: 0.4,
        fill: true,
        backgroundColor: accent + '1a' // 10% opacity
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: text, font: { family: 'Quantico', size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { color: text, font: { family: 'Quantico', size: 10 } }
        }
      }
    }
  });
}
