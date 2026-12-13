// Average rating (one decimal) and count of visible Reviews, for each Turf.
// Hidden Reviews are left out. Worked out when read, which is enough at this scale.
export async function getRatings(Review, turfIds) {
  const rows = await Review.aggregate([
    { $match: { turfId: { $in: turfIds }, hidden: false } },
    { $group: { _id: '$turfId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  return new Map(rows.map((row) => [row._id, { ratingAverage: Math.round(row.average * 10) / 10, reviewCount: row.count }]))
}

// Turf documents as clients see them, plus ratingAverage (null with no Reviews) and reviewCount
export async function withRatings(Review, turfs) {
  const ratings = await getRatings(Review, turfs.map((turf) => turf.id))
  return turfs.map((turf) => ({
    ...turf.toJSON(),
    ratingAverage: null,
    reviewCount: 0,
    ...ratings.get(turf.id),
  }))
}
