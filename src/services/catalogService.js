import kkphim from "./kkphimService.js";
import { isMovieAllowed } from "./contentPolicy.js";

export const validSlug = slug => typeof slug === "string" && /^[a-z0-9-]{1,200}$/.test(slug);

// Resolve using the source detail, never trust the metadata saved by a browser.
export async function resolveMovie(slug, policy) {
  if (!validSlug(slug) || policy.movies.some(item => item.slug === slug)) return null;
  try {
    const { data } = await kkphim.get(`/phim/${slug}`);
    const movie = data?.movie;
    if (data?.status !== true || movie?.slug !== slug || typeof movie.name !== "string" ||
        !movie.name.trim() || !isMovieAllowed(movie, policy)) return null;
    return { slug: movie.slug, name: movie.name, thumb_url: movie.thumb_url, poster_url: movie.poster_url };
  } catch (error) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}

export async function resolveMovies(slugs, policy) {
  const unique = [...new Set(slugs.filter(validSlug))];
  const movies = [];
  // Bound parallel requests to KKPhim, even when a saved list is large.
  for (let index = 0; index < unique.length; index += 5) {
    const batch = await Promise.all(unique.slice(index, index + 5).map(slug => resolveMovie(slug, policy)));
    movies.push(...batch.filter(Boolean));
  }
  return movies;
}
