import express from "express";
import {
  register,
  login,
  getMe,
  postAddFavoriteMovie,
  postDeleteFavoriteMovie,
  getFavoriteMovie,
  changePassword,
} from "../controllers/user.controler.js";
import authMiddleware from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authMiddleware, getMe);
router.post("/add-favorite-movie", authMiddleware, postAddFavoriteMovie);
router.post("/remove-favorite-movie", authMiddleware, postDeleteFavoriteMovie);
router.get("/favorite-movie/:userId", authMiddleware, getFavoriteMovie);
router.put("/change-password", authMiddleware, changePassword);
export default router;
