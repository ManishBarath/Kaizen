import { useState } from 'react';

// The initial class is applied by the inline script in index.html to avoid a flash.
export const useTheme = () => {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggle = () => {
    const next = !isDark;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    setIsDark(next);
  };

  return { isDark, toggle };
};
