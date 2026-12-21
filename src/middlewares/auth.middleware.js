import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    const err = new Error("Không có token, truy cập bị từ chối");
    err.statusCode = 401;
    return next(err);
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (typeof decoded?.id !== "string" || !decoded.id) throw new Error("Missing user ID");
    req.user = { id: decoded.id };
    next();
  } catch {
    const err = new Error("Token không hợp lệ hoặc đã hết hạn");
    err.statusCode = 401;
    next(err);
  }
};

export const adminOnly = async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  try {
    const user = await User.findById(req.user.id).select("role").lean();
    if (user?.role !== "admin") return res.status(403).json({ message: "Chỉ admin mới có quyền truy cập" });
    next();
  } catch (error) {
    next(error);
  }
};

export default authMiddleware;
