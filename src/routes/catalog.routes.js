import express from "express";
import { getPolicy, isMovieAllowed } from "../services/contentPolicy.js";
import kkphim from "../services/kkphimService.js";
import { resolveMovies, validSlug } from "../services/catalogService.js";

const router = express.Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post("/resolve", async (req, res, next) => {
  try {
    const { slugs } = req.body || {};
    if (!Array.isArray(slugs) || slugs.length > 50 || !slugs.every(validSlug)) {
      return res.status(400).json({ message: "Danh sách slug không hợp lệ (tối đa 50 phim)" });
    }
    const movies = await resolveMovies(slugs, await getPolicy());
    res.set("Cache-Control", "no-store").json({ movies });
  } catch (error) { next(error); }
});

const queryKeys = new Set(["page", "sort_field", "sort_type", "sort_lang", "category", "country", "year", "limit", "keyword"]);
function validQuery(query) {
  return Object.entries(query).every(([key, value]) => {
    if (!queryKeys.has(key) || typeof value !== "string" || value.length > 100) return false;
    if (value === "") return true;
    if (key === "page") return /^[1-9]\d{0,4}$/.test(value);
    if (key === "limit") return /^[1-9]\d?$/.test(value) && Number(value) <= 64;
    if (key === "year") return /^\d{4}$/.test(value);
    if (key === "sort_field") return ["modified.time", "_id", "year"].includes(value);
    if (key === "sort_type") return ["asc", "desc"].includes(value);
    if (key === "sort_lang") return ["vietsub", "thuyet-minh", "long-tieng"].includes(value);
    if (key === "category" || key === "country") return validSlug(value);
    return true;
  });
}

// Only forward catalog endpoints used by the application, never arbitrary URLs.
router.get(/^(\/the-loai|\/quoc-gia|\/phim\/[a-z0-9-]+|\/danh-sach\/phim-moi-cap-nhat-v3|\/v1\/api\/(?:danh-sach\/(?:phim-bo|phim-le)|tim-kiem|the-loai\/[a-z0-9-]+|quoc-gia\/[a-z0-9-]+))$/, async (req, res, next) => {
  try {
    if (!validQuery(req.query)) return res.status(400).json({ message: "Tham số tìm kiếm không hợp lệ" });
    const policy = await getPolicy();
    const path = req.path;
    const detail = path.startsWith("/phim/");
    const category = path === "/the-loai";
    const country = path === "/quoc-gia";
    const slug = path.split("/").pop();
    if ((detail && policy.movies.some(item => item.slug === slug)) ||
        (path.startsWith("/v1/api/the-loai/") && policy.categories.some(item => item.slug === slug)) ||
        (path.startsWith("/v1/api/quoc-gia/") && policy.countries.some(item => item.slug === slug))) {
      return res.status(404).json({ message: "Không tìm thấy nội dung" });
    }
    const { data } = await kkphim.get(path, { params: req.query });
    if (detail) {
      if (!isMovieAllowed(data.movie, policy)) return res.status(404).json({ message: "Không tìm thấy nội dung" });
    } else if (category || country) {
      const blocked = category ? policy.categories : policy.countries;
      if (!Array.isArray(data?.data?.items)) throw new Error("Dữ liệu danh mục không hợp lệ");
      data.data.items = data.data.items.filter(item => !blocked.some(entry => entry.slug === item.slug));
    } else {
      const container = Array.isArray(data.items) ? data : data.data;
      if (!Array.isArray(container?.items)) throw new Error("Dữ liệu danh sách phim không hợp lệ");
      container.items = container.items.filter(movie => isMovieAllowed(movie, policy));
    }
    res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    next(error);
  }
});

export default router;
