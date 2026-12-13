import { useEffect, ReactNode } from 'react';
import { Theme, useThemeStore } from '../stores/themeStore';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('eventora_theme', theme);
  }, [theme]);

  return <>{children}</>;
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  return { theme, toggleTheme };
}
