import type { ReactNode } from 'react'

import { useState } from 'react'

import type { Theme } from './theme-context'

import { ThemeContext } from './theme-context'

export interface ThemeProviderProps {
  initialTheme: Theme
  children: ReactNode
}

export function ThemeProvider({ initialTheme, children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  return <ThemeContext value={{ theme, setTheme }}>{children}</ThemeContext>
}
