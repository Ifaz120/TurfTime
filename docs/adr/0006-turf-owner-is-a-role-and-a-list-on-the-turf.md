# A Turf owner is a role plus a list of owners on each Turf

A person is a Turf owner when their user document has `role: 'owner'` (like Admin, ADR-0005) and their uid is in the `ownerIds` of the Turfs they run. The role opens the dashboard; `ownerIds` decides which Turfs it shows. Both are checked on every dashboard request, so removing an owner takes effect on their next request. An owner asking for another Turf's Bookings, Blocks or Reviews gets "not found", never "forbidden".

Only an Admin assigns owners, by email, from the Turfs tab. Assigning sets the role to `owner` (a Player becomes an owner; an Admin can't be assigned). Removing someone from their last Turf sets an `owner` back to `player`; an Admin's role is never changed by ownership. One Turf can have many owners and one owner many Turfs.

We chose a role plus `ownerIds` over deriving "owner" from `ownerIds` alone so there is one field to check for who can open the dashboard, and so a person is exactly one of Player, owner or Admin. Owners keep every Player ability.
