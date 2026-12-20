import express from "express";
import { getFavoriteMovie, postAddFavoriteMovie, postDeleteFavoriteMovie } from "../controllers/favoriteMovie.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/add-favorite-movie", authMiddleware, postAddFavoriteMovie);
router.post("/remove-favorite-movie", authMiddleware, postDeleteFavoriteMovie);
router.get("/favorite-movie/:userId", authMiddleware, getFavoriteMovie);
export default router;
