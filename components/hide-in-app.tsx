'use client'

import { useEffect, useState } from 'react'
import { isNativeApp } from '@/lib/native-app'

// For things that only make sense in a web browser, like "Add to Home Screen".
export function HideInApp({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => setHidden(isNativeApp()), [])
  return hidden ? null : <>{children}</>
}
