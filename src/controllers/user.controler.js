import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

const generateToken = user => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);

// POST /api/v1/users/register
export const register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      const err = new Error("username, email và password là bắt buộc");
      err.statusCode = 400;
      return next(err);
    }

    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) {
      const err = new Error("Email hoặc username đã tồn tại");
      err.statusCode = 409;
      return next(err);
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed });

    const token = generateToken(user);
    res.status(201).json({
      success: true,
      token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/users/login
export const login = async (req, res, next) => {
  try {
    const { login: loginInput, password } = req.body;
    if (!loginInput || !password) {
      const err = new Error("email/username và password là bắt buộc");
      err.statusCode = 400;
      return next(err);
    }

    const user = await User.findOne({
      $or: [{ email: loginInput.toLowerCase() }, { username: loginInput }],
    });
    if (!user || !user.password) {
      const err = new Error("Thông tin đăng nhập không đúng");
      err.statusCode = 401;
      return next(err);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const err = new Error("Thông tin đăng nhập không đúng");
      err.statusCode = 401;
      return next(err);
    }

    const token = generateToken(user);
    res.json({
      success: true,
      token,
      user: { id: user._id, username: user.username, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/users/me  (cần auth middleware)
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

export const getFavoriteMovie = async (req, res, next) => {
  const { userId } = req.params;
  try {
    const user = await User.findById(userId);
    res.status(200).json({
      favoriteMovie: user.favoriteMovie,
    });
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};

export const postAddFavoriteMovie = async (req, res, next) => {
  const { userId, movieData } = req.body;
  try {
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $addToSet: { favoriteMovie: movieData },
      },
      { returnDocument: "after" },
    );

    res.status(200).json({
      message: "Đã thêm vào danh sách yêu thích",
      favorites: updatedUser.favoriteMovie,
    });
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};

export const postDeleteFavoriteMovie = async (req, res, next) => {
  const { userId, slug } = req.body;
  try {
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $pull: { favoriteMovie: { slug: slug } },
      },
      { returnDocument: "after" },
    );
    res.status(200).json(updatedUser.favoriteMovie);
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};

// PUT /api/v1/users/change-password  (cần auth middleware)
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      const err = new Error("currentPassword và newPassword là bắt buộc");
      err.statusCode = 400;
      return next(err);
    }

    if (newPassword.length < 6) {
      const err = new Error("Mật khẩu mới phải có ít nhất 6 ký tự");
      err.statusCode = 400;
      return next(err);
    }

    const user = await User.findById(req.user.id);
    if (!user || !user.password) {
      const err = new Error("Không tìm thấy người dùng");
      err.statusCode = 404;
      return next(err);
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      const err = new Error("Mật khẩu hiện tại không đúng");
      err.statusCode = 401;
      return next(err);
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ success: true, message: "Đổi mật khẩu thành công" });
  } catch (err) {
    next(err);
  }
};
