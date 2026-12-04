// Types for the virtual modules served by src/profile/vite/profile-plugin.ts.

declare module 'virtual:profile/sprite-overrides' {
  const overrides: Readonly<Record<string, { width: number; height: number; data: Uint8Array }>>
  export default overrides
}
