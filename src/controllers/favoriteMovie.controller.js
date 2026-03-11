import favoriteMovie from "../models/favoriteMovie.model.js";

export const getFavoriteMovie = async (req, res, next) => {
  const { userId } = req.params;
  const limit = parseInt(req.query.limit) || 0;
  try {
    const favoriteMovies = await favoriteMovie.findOne({ user_id: userId }).sort({ updateAt: -1 }).limit(limit);
    res.status(200).json({
      favoriteMovie: favoriteMovies.favoriteMovies,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};

export const postAddFavoriteMovie = async (req, res, next) => {
  const { userId, movieData } = req.body;
  try {
    const updatedFavoriteMovie = await favoriteMovie.findOneAndUpdate(
      { user_id: userId },
      {
        $addToSet: { favoriteMovies: movieData },
      },
      { returnDocument: "after", upsert: true, new: true },
    );
    res.status(200).json({
      message: "Đã thêm vào danh sách yêu thích",
      favorites: updatedFavoriteMovie.favoriteMovies,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};

export const postDeleteFavoriteMovie = async (req, res, next) => {
  const { userId, slug } = req.body;
  try {
    const updatedFavoriteMovie = await favoriteMovie.findOneAndUpdate(
      { user_id: userId },
      {
        $pull: { favoriteMovies: { slug: slug } },
      },
      { returnDocument: "after" },
    );
    res.status(200).json(updatedFavoriteMovie.favoriteMovies);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};
