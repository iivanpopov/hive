import { use } from 'react'

import { LOCAL_STORAGE } from '@/constants/local-storage'

import type { Theme } from './theme-context'

import { ThemeContext } from './theme-context'

export function useTheme() {
  const { theme, setTheme } = use(ThemeContext)

  const set = (nextTheme: Theme) => {
    setTheme(nextTheme)

    document.documentElement.classList.remove('dark', 'light')
    document.documentElement.classList.add(nextTheme)

    localStorage.setItem(LOCAL_STORAGE.theme, nextTheme)
  }

  return { value: theme, set }
}
