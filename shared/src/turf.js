import { SPORTS } from './validation.js'

// A Turf's id: a lowercase, hyphenated slug of its name, made once when the Turf
// is added and never changed, because links and old Bookings use it.
// Empty when the name has no Latin letters or digits to make one from.
export function makeTurfId(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// The details an Admin sets on a Turf. Its id is made from the name; `active` is separate.
export const TURF_FIELDS = ['name', 'location', 'sports', 'dayRate', 'peakRate', 'image', 'description', 'amenities']

export const AMENITY_MAX = 40
export const DESCRIPTION_MAX = 500

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function isWholeTaka(value) {
  if (value === '' || value === null || value === undefined) return false
  const amount = Number(value)
  return Number.isInteger(amount) && amount > 0
}

// True for an http:// or https:// link
export function isWebLink(value) {
  try {
    return ['http:', 'https:'].includes(new URL(text(value)).protocol)
  } catch {
    return false
  }
}

function rateProblem(value, which) {
  return isWholeTaka(value) ? '' : `Enter the ${which} rate as a whole number of Taka above 0.`
}

// Returns { field: message } for each invalid detail of a Turf; empty means valid.
// Used by the Admin form and by the server, for adding and editing alike. Only a new
// Turf's name must make an id: an existing Turf keeps the id it already has.
export function validateTurfDetails(
  { name, location, sports, dayRate, peakRate, image, description = '', amenities = [] },
  { isNew = false } = {},
) {
  const errors = {}

  if (!text(name)) errors.name = 'Enter the Turf name.'
  else if (isNew && !makeTurfId(name)) {
    errors.name = 'Use letters or numbers in the name: the Turf id is made from it.'
  }

  if (!text(location)) errors.location = 'Enter the location.'

  if (!Array.isArray(sports) || sports.length === 0) errors.sports = 'Pick at least one sport.'
  else if (!sports.every((sport) => SPORTS.includes(sport))) errors.sports = `Pick ${SPORTS.join(' or ')}.`

  const day = rateProblem(dayRate, 'day')
  if (day) errors.dayRate = day
  const peak = rateProblem(peakRate, 'peak')
  if (peak) errors.peakRate = peak

  if (!isWebLink(image)) errors.image = 'Enter an image link starting with http:// or https://.'

  if (typeof description !== 'string') errors.description = 'Enter the description as text.'
  else if (description.trim().length > DESCRIPTION_MAX) {
    errors.description = `Keep the description to ${DESCRIPTION_MAX} characters.`
  }

  if (!Array.isArray(amenities)) errors.amenities = 'Amenities must be a list.'
  else if (!amenities.every((amenity) => text(amenity) && text(amenity).length <= AMENITY_MAX)) {
    errors.amenities = `Each amenity needs 1 to ${AMENITY_MAX} characters.`
  }

  return errors
}
