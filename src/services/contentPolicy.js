import ContentPolicy from "../models/contentPolicy.model.js";

export const getPolicy = () =>
  ContentPolicy.findOneAndUpdate({ _id: "main" }, { $setOnInsert: { _id: "main" } }, {
    upsert: true, new: true, setDefaultsOnInsert: true,
  }).lean();

export const isMovieAllowed = (movie, policy) => {
  if (!movie?.slug || policy.movies.some(entry => entry.slug === movie.slug)) return false;
  for (const [field, list] of [["category", policy.categories], ["country", policy.countries]]) {
    if (list.length && !Array.isArray(movie[field])) return false;
    if (Array.isArray(movie[field]) && movie[field].some(item => !item || typeof item.slug !== "string" ||
      list.some(entry => entry.slug === item.slug))) return false;
  }
  return true;
};
