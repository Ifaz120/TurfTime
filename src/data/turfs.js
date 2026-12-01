const unsplash = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&h=600&q=70`

export const turfs = [
  {
    id: 'agrabad-arena',
    name: 'Agrabad Arena',
    location: 'Agrabad C/A, Chattogram',
    sports: ['Football'],
    image: unsplash('1624880357913-a8539238245b'),
    dayRate: 1500,
    peakRate: 2500,
    description:
      'A 7-a-side artificial grass pitch with bright floodlights, close to Agrabad access road.',
    amenities: ['Floodlights', 'Changing room', 'Parking', 'Drinking water'],
  },
  {
    id: 'khulshi-cricket-nets',
    name: 'Khulshi Cricket Ground',
    location: 'South Khulshi, Chattogram',
    sports: ['Cricket'],
    image: unsplash('1531415074968-036ba1b575da'),
    dayRate: 1200,
    peakRate: 2000,
    description:
      'A netted box-cricket turf with a true-bouncing pitch, ideal for short-format matches.',
    amenities: ['Side nets', 'Stumps and bats', 'Seating', 'Drinking water'],
  },
  {
    id: 'halishahar-sports-hub',
    name: 'Halishahar Sports Hub',
    location: 'Halishahar Housing Estate, Chattogram',
    sports: ['Football', 'Cricket'],
    image: unsplash('1540747913346-19e32dc3e97e'),
    dayRate: 1800,
    peakRate: 3000,
    description:
      'Our largest ground, marked for both football and cricket, with space for spectators.',
    amenities: ['Floodlights', 'Changing room', 'Parking', 'Cafe', 'First aid kit'],
  },
]

export function getTurfById(id) {
  return turfs.find((turf) => turf.id === id)
}
