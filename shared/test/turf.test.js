import { describe, expect, it } from 'vitest'
import { DESCRIPTION_MAX, isWebLink, makeTurfId, validateTurfDetails } from '../src/index.js'

describe('makeTurfId', () => {
  it.each([
    ['Agrabad Arena', 'agrabad-arena'],
    ['  GEC  Circle 5-a-side ', 'gec-circle-5-a-side'],
    ["Khulshi's Cricket Nets!", 'khulshi-s-cricket-nets'],
    ['Pahartali -- Turf', 'pahartali-turf'],
  ])('makes %j into %j', (name, id) => {
    expect(makeTurfId(name)).toBe(id)
  })

  it('gives an empty id when the name has no letters or digits it can use', () => {
    expect(makeTurfId('!!!')).toBe('')
  })
})

describe('validateTurfDetails', () => {
  const valid = {
    name: 'GEC Circle Turf',
    location: 'GEC Circle, Chattogram',
    sports: ['Football', 'Cricket'],
    dayRate: 1200,
    peakRate: 2000,
    image: 'https://example.com/gec.jpg',
    description: 'A new 6-a-side Turf.',
    amenities: ['Floodlights', 'Parking'],
  }

  it('accepts valid details', () => {
    expect(validateTurfDetails(valid)).toEqual({})
  })

  it('accepts a missing description and no amenities', () => {
    expect(validateTurfDetails({ ...valid, description: undefined, amenities: [] })).toEqual({})
  })

  it('accepts rates typed into a form as text', () => {
    expect(validateTurfDetails({ ...valid, dayRate: '1200', peakRate: '2000' })).toEqual({})
  })

  it.each([
    ['name', { name: '  ' }, 'Enter the Turf name.'],
    ['location', { location: '' }, 'Enter the location.'],
    ['sports', { sports: [] }, 'Pick at least one sport.'],
    ['sports', { sports: ['Football', 'Tennis'] }, 'Pick Football or Cricket.'],
    ['sports', { sports: 'Football' }, 'Pick at least one sport.'],
    ['dayRate', { dayRate: 0 }, 'Enter the day rate as a whole number of Taka above 0.'],
    ['dayRate', { dayRate: 1200.5 }, 'Enter the day rate as a whole number of Taka above 0.'],
    ['peakRate', { peakRate: '' }, 'Enter the peak rate as a whole number of Taka above 0.'],
    ['peakRate', { peakRate: -5 }, 'Enter the peak rate as a whole number of Taka above 0.'],
    ['image', { image: 'ftp://example.com/a.jpg' }, 'Enter an image link starting with http:// or https://.'],
    ['image', { image: 'not a link' }, 'Enter an image link starting with http:// or https://.'],
    ['amenities', { amenities: ['Parking', ''] }, 'Each amenity needs 1 to 40 characters.'],
    ['amenities', { amenities: ['x'.repeat(41)] }, 'Each amenity needs 1 to 40 characters.'],
    ['amenities', { amenities: 'Parking' }, 'Amenities must be a list.'],
    ['description', { description: { text: 'x' } }, 'Enter the description as text.'],
    ['description', { description: 'x'.repeat(501) }, 'Keep the description to 500 characters.'],
  ])('refuses a bad %s', (field, change, message) => {
    expect(validateTurfDetails({ ...valid, ...change })).toEqual({ [field]: message })
  })
})

describe('validateTurfDetails when adding a Turf', () => {
  const valid = {
    name: 'GEC Circle Turf',
    location: 'GEC Circle, Chattogram',
    sports: ['Football'],
    dayRate: 1200,
    peakRate: 2000,
    image: 'https://example.com/gec.jpg',
  }

  it('needs a name it can make an id from', () => {
    expect(validateTurfDetails({ ...valid, name: '!!!' }, { isNew: true })).toEqual({
      name: 'Use letters or numbers in the name: the Turf id is made from it.',
    })
  })

  it('lets an edit use any name, since the id never changes', () => {
    expect(validateTurfDetails({ ...valid, name: 'আগ্রাবাদ টার্ফ' })).toEqual({})
  })

  it(`accepts a description of exactly ${DESCRIPTION_MAX} characters`, () => {
    expect(validateTurfDetails({ ...valid, description: 'x'.repeat(DESCRIPTION_MAX) })).toEqual({})
  })
})

describe('isWebLink', () => {
  it.each([
    ['https://example.com/a.jpg', true],
    ['  http://example.com/a.jpg ', true],
    ['ftp://example.com/a.jpg', false],
    ['example.com/a.jpg', false],
    [undefined, false],
  ])('%j is %s', (value, expected) => {
    expect(isWebLink(value)).toBe(expected)
  })
})
