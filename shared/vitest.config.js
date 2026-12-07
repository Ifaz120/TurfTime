import { defineConfig } from 'vitest/config'

// Run every test in a timezone far from Dhaka, to prove the module never
// reads the host's local time (ADR-0001). Workers inherit this.
process.env.TZ = 'America/New_York'

export default defineConfig({})
