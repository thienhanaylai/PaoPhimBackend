import express from "express";
import userRoutes from "./user.routes.js";
import favoriteMoviesRoutes from "./favoriteMovie.route.js";

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "API is running" });
});

router.use("/users", userRoutes);
router.use("/favorite", favoriteMoviesRoutes);
export default router;
