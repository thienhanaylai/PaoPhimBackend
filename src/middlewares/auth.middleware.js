import jwt from "jsonwebtoken";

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
    req.user = decoded; // { id, role }
    next();
  } catch {
    const err = new Error("Token không hợp lệ hoặc đã hết hạn");
    err.statusCode = 401;
    next(err);
  }
};

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") {
    const err = new Error("Chỉ admin mới có quyền truy cập");
    err.statusCode = 403;
    return next(err);
  }
  next();
};

export default authMiddleware;
