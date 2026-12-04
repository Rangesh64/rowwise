'use client'

import {useSyncExternalStore} from 'react'

const query = '(prefers-reduced-motion: reduce)'
function subscribe(notify: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change',notify)
  return () => media.removeEventListener('change',notify)
}
const preference = () => window.matchMedia(query).matches
const serverPreference = () => true

export function useReducedMotion() {
  return useSyncExternalStore(subscribe,preference,serverPreference)
}
