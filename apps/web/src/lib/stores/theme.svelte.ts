class ThemeState {
  current = $state<'light' | 'dark'>('light')

  init() {
    if (typeof window === 'undefined') return
    const saved = localStorage.getItem('cf_theme')
    this.current = saved === 'dark' ? 'dark' : 'light'
    this.apply()
  }

  toggle() {
    this.current = this.current === 'dark' ? 'light' : 'dark'
    if (typeof window !== 'undefined') {
      localStorage.setItem('cf_theme', this.current)
    }
    this.apply()
  }

  private apply() {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('dark', this.current === 'dark')
  }
}

export const themeState = new ThemeState()
