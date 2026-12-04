import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { applyTheme, getStoredTheme, storeTheme } from '../lib/theme.js';

const OPTIONS = [
  { id: 'system', label: 'Auto', icon: 'monitor', title: 'Follow system theme' },
  { id: 'light', label: 'Light', icon: 'sun', title: 'Light theme' },
  { id: 'dark', label: 'Dark', icon: 'moon', title: 'Dark theme' },
];

export default function ThemeToggle() {
  const [mode, setMode] = useState(() => getStoredTheme());

  useEffect(() => {
    applyTheme(mode);
    storeTheme(mode);
  }, [mode]);

  return (
    <div className="theme-toggle" role="group" aria-label="Color theme">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={mode === o.id}
          title={o.title}
          onClick={() => setMode(o.id)}
        >
          <Icon name={o.icon} size={16} />
          <span className="sr-only">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
