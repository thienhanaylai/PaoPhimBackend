import express from "express";
import userRoutes from "./user.routes.js";
import favoriteMoviesRoutes from "./favoriteMovie.route.js";
import catalogRoutes from "./catalog.routes.js";
import adminPolicyRoutes from "./adminPolicy.routes.js";

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "API is running" });
});

router.use("/users", userRoutes);
router.use("/favorite", favoriteMoviesRoutes);
router.use("/catalog", catalogRoutes);
router.use("/admin/content-policy", adminPolicyRoutes);
export default router;
