import favoriteMovie from "../models/favoriteMovie.model.js";
import { getPolicy } from "../services/contentPolicy.js";
import { resolveMovie, resolveMovies, validSlug } from "../services/catalogService.js";

const isOwner = (req, userId) => typeof userId === "string" && req.user.id === userId;

export const getFavoriteMovie = async (req, res, next) => {
  try {
    if (!isOwner(req, req.params.userId)) return res.status(403).json({ message: "Không có quyền truy cập" });
    const saved = await favoriteMovie.findOne({ user_id: req.user.id }).lean();
    const movies = await resolveMovies((saved?.favoriteMovies || []).map(item => item.slug), await getPolicy());
    res.set("Cache-Control", "no-store").json({ favoriteMovie: movies });
  } catch (error) { next(error); }
};

export const postAddFavoriteMovie = async (req, res, next) => {
  try {
    const { userId, movieData } = req.body || {};
    if (!isOwner(req, userId)) return res.status(403).json({ message: "Không có quyền truy cập" });
    if (!validSlug(movieData?.slug)) return res.status(400).json({ message: "Slug phim không hợp lệ" });
    const policy = await getPolicy();
    const movie = await resolveMovie(movieData.slug, policy);
    if (!movie) return res.status(404).json({ message: "Không tìm thấy phim" });
    const saved = await favoriteMovie.findOneAndUpdate(
      { user_id: req.user.id },
      { $addToSet: { favoriteMovies: movie } },
      { returnDocument: "after", upsert: true },
    ).lean();
    const favorites = await resolveMovies(saved.favoriteMovies.map(item => item.slug), policy);
    res.set("Cache-Control", "no-store").json({ message: "Đã thêm vào danh sách yêu thích", favorites });
  } catch (error) { next(error); }
};

export const postDeleteFavoriteMovie = async (req, res, next) => {
  try {
    const { userId, slug } = req.body || {};
    if (!isOwner(req, userId)) return res.status(403).json({ message: "Không có quyền truy cập" });
    if (!validSlug(slug)) return res.status(400).json({ message: "Slug phim không hợp lệ" });
    const saved = await favoriteMovie.findOneAndUpdate(
      { user_id: req.user.id }, { $pull: { favoriteMovies: { slug } } }, { returnDocument: "after" },
    ).lean();
    const movies = await resolveMovies((saved?.favoriteMovies || []).map(item => item.slug), await getPolicy());
    res.set("Cache-Control", "no-store").json(movies);
  } catch (error) { next(error); }
};
