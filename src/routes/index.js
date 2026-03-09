import express from "express";
import userRoutes from "./user.routes.js";

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "API is running" });
});

router.use("/users", userRoutes);

export default router;
