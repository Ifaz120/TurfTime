# All times are Chattogram time (UTC+6)

A Booking stores its date (`YYYY-MM-DD`) and start hour with no timezone. We read every date and hour as Chattogram time (Asia/Dhaka, UTC+6, no daylight saving) on both the client and the server, not in the browser's local timezone. The Cancellation cutoff has to be enforced by the server, whose clock may run in any timezone (hosting platforms default to UTC), so Start must be a fixed instant. All the Turfs are in Chattogram, so a player's own timezone has no say in when a Slot happens.

## Consequences

- Client helpers such as "is this Slot past" and "has this Booking started" must compute from UTC+6 and not use `new Date().getHours()`.
- The server computes Start as the date plus start hour at UTC+6, and never relies on the host's timezone (`TZ`). If TurfTime ever adds Turfs outside Bangladesh, each Turf needs its own timezone.
