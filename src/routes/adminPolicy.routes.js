import express from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import User from "../models/user.model.js";
import ContentPolicy from "../models/contentPolicy.model.js";
import { getPolicy } from "../services/contentPolicy.js";
import kkphim from "../services/kkphimService.js";

const router = express.Router();
router.use(authMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("role").lean();
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Chỉ admin mới có quyền truy cập" });
    next();
  } catch (error) { next(error); }
});

router.get("/", async (req, res, next) => {
  try { res.set("Cache-Control", "no-store").json(await getPolicy()); } catch (error) { next(error); }
});

router.get("/search", async (req, res, next) => {
  try {
    const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
    if (!keyword || keyword.length > 100) return res.status(400).json({ message: "Từ khóa không hợp lệ" });
    const { data } = await kkphim.get("/v1/api/tim-kiem", {
      params: { keyword, limit: 20 },
    });
    if (!Array.isArray(data?.data?.items)) throw new Error("Dữ liệu tìm kiếm không hợp lệ");
    res.json(data.data.items.map(({ slug, name, origin_name }) => ({ slug, name, origin_name })));
  } catch (error) { next(error); }
});

router.get("/options/:type", async (req, res, next) => {
  try {
    const paths = { categories: "/the-loai", countries: "/quoc-gia" };
    if (!Object.hasOwn(paths, req.params.type)) return res.status(400).json({ message: "Loại không hợp lệ" });
    const { data } = await kkphim.get(paths[req.params.type]);
    if (!Array.isArray(data?.data?.items)) throw new Error("Dữ liệu danh mục không hợp lệ");
    res.json(data.data.items);
  } catch (error) { next(error); }
});

router.put("/:type/:slug", async (req, res, next) => {
  try {
    const { type, slug } = req.params;
    if (!["movies", "categories", "countries"].includes(type) || !/^[a-z0-9-]{1,200}$/.test(slug) ||
        (req.body.name !== undefined && (typeof req.body.name !== "string" || req.body.name.length > 200))) {
      return res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    }
    await getPolicy();
    // The condition makes repeated requests idempotent without overwriting concurrent changes.
    await ContentPolicy.updateOne({ _id: "main", [`${type}.slug`]: { $ne: slug } },
      { $push: { [type]: { slug, name: (req.body.name || "").trim() } } });
    res.json(await getPolicy());
  } catch (error) { next(error); }
});

router.delete("/:type/:slug", async (req, res, next) => {
  try {
    const { type, slug } = req.params;
    if (!["movies", "categories", "countries"].includes(type) || !/^[a-z0-9-]{1,200}$/.test(slug)) {
      return res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    }
    await getPolicy();
    await ContentPolicy.updateOne({ _id: "main" }, { $pull: { [type]: { slug } } });
    res.json(await getPolicy());
  } catch (error) { next(error); }
});

export default router;
