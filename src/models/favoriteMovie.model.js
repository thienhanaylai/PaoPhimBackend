import mongoose from "mongoose";

const favoriteMovieSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  favoriteMovies: {
    type: [
      {
        slug: { type: String, required: true },
        name: { type: String, required: true },
        thumb_url: { type: String },
        poster_url: { type: String },
      },
      { _id: false, timestamps: true },
    ],
    default: [],
  },
});

export default mongoose.model("FavoriteMovie", favoriteMovieSchema);
