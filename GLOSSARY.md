# TurfTime

Hourly booking of football and cricket turfs in Chattogram, Bangladesh.

## Language

### Turfs and time

**Turf**:
A bookable playing ground with its own day and peak hourly rates. A Turf is never deleted, only deactivated.
_Avoid_: Ground, pitch, venue, arena

**Deactivated Turf**:
A Turf hidden from Players that takes no new Bookings. Its existing Bookings stay valid.
_Avoid_: Deleted turf, archived turf, closed turf

**Slot**:
One bookable hour on one Turf on one date.
_Avoid_: Time slot, hour block

**Open**:
A Slot that is not booked, not Blocked and not past, so a Player can book it.
_Avoid_: Free, available, vacant

**Peak hour**:
A Slot from 6 PM onwards, charged at the Turf's peak rate.
_Avoid_: Night hour, prime time

**Chattogram time**:
The single clock every Slot and Booking is read in (UTC+6), whatever timezone the player is in.
_Avoid_: Local time, server time

### People

**Player**:
A signed-in user who books Turfs.
_Avoid_: Customer, user, member

**Turf owner**:
A person an Admin has assigned to run one or more specific Turfs. They manage only those Turfs' Bookings, Blocks, details and totals, and can read their Reviews, but cannot create Turfs, assign owners or hide Reviews. They keep all Player abilities.
_Avoid_: Owner (on its own), manager, staff

**Admin**:
A trusted person who manages every Turf, Booking and Block across the whole platform.
_Avoid_: Manager, staff

### Bookings

**Booking**:
One player's claim on one to three consecutive Slots on one Turf.
_Avoid_: Reservation, order

**Start**:
The beginning of a Booking's first Slot. Once a Booking has started it can no longer be cancelled.
_Avoid_: Kick-off, session start

**Played Booking**:
A Booking that was never cancelled and whose last Slot has ended.
_Avoid_: Past booking, completed booking, finished match

**Cancellation**:
Withdrawing a Booking before its Start, by its Player, a Turf owner or an Admin, which frees its Slots. The Booking is kept as history, never deleted.
_Avoid_: Delete, revocation

**Cancellation reason**:
The explanation an Admin or Turf owner must give when cancelling a Player's Booking, shown to that Player.
_Avoid_: Note, comment

**Cancellation cutoff**:
The point 6 hours before a Booking's Start, after which its Player can no longer cancel it. Admins and Turf owners are not bound by it.
_Avoid_: Deadline, lock time

**Pending Booking**:
A Pay now Booking that holds its Slots for 10 minutes while the Player pays. It isn't confirmed: it counts nowhere (not Played, not in Totals, no Reminder or confirmation email). If paid in time it becomes a Booking; if payment fails, is cancelled or runs out of time, it is released.
_Avoid_: Draft booking, unpaid booking, reserved

**Paid online**:
A Booking whose full price the gateway has confirmed to our server. Its Player owes nothing at the Turf.
_Avoid_: Prepaid, deposit

**Refund due**:
A Paid online Booking that was cancelled, or a payment that arrived too late to be confirmed. The full amount is owed back and is paid by hand, then marked refunded by an Admin.
_Avoid_: Chargeback, pending refund

### Blocks

**Block**:
One or more consecutive Slots on one Turf and date that an Admin or Turf owner takes off sale, with a reason. A Block can never cover a booked Slot.
_Avoid_: Closure, maintenance slot, hold

**Unavailable**:
How a Player sees a Blocked Slot. The reason is not shown to Players.
_Avoid_: Closed, disabled

### Dashboard

**Expected revenue**:
The total price of confirmed Bookings. Whatever isn't Paid online is paid at the Turf, so this is never all cash collected.
_Avoid_: Revenue, earnings, income, sales

**Paid online (total)**:
The part of Expected revenue already collected through the gateway.

**Occupancy**:
Booked hours as a share of open hours for a Turf over a period. Blocked Slots don't count as open hours.
_Avoid_: Utilisation, usage rate

### Reviews and reminders

**Review**:
A Player's 1–5 star rating of a Turf, with optional text. Only a Player with a Played Booking at that Turf can write one, and each Player has at most one per Turf.
_Avoid_: Rating, feedback, comment

**Average rating**:
The mean of a Turf's visible Reviews' stars, to one decimal, shown with the number of visible Reviews. Hidden Reviews are left out.
_Avoid_: Score, Turf rating

**Hidden Review**:
A Review an Admin has taken out of public view. It is never deleted and does not count toward the Turf's average.
_Avoid_: Deleted review, removed review

**Reminder**:
The email a Player gets 2 hours before a Booking's Start.
_Avoid_: Notification, alert
