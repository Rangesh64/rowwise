export function returnPath(value: string | null) {
  if (!value?.startsWith('/') || /[\\\u0000-\u001f]/.test(value) || value.startsWith('//')) return '/bookings'
  return value
}
