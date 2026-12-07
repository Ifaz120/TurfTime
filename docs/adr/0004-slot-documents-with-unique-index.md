# One Slot document per taken hour, guarded by a unique index

Every booked or Blocked hour is a document in a `slots` collection with a unique index on `{turfId, date, hour}`. A Booking and its Slot documents are inserted in one MongoDB transaction, and a duplicate-key error means the hour was already taken, so nothing is saved. A Block is a Slot document of kind `block`, so a Block and a Booking can never cover the same hour. We chose this over storing the hours in an array on the Booking (with a partial unique multikey index) because that would force Blocks into the Bookings collection to make them collide.

## Consequences

- Transactions need a replica set: MongoDB Atlas (the free M0 tier included) for dev and production, and `mongodb-memory-server` in replica-set mode for tests. A plain standalone `mongod` will not work.
- A Cancellation deletes the Booking's Slot documents in the same transaction that marks the Booking cancelled.
- "Which hours are taken on this Turf and date" is one indexed query, and it returns no Player data.
