import mongoose from "mongoose";

const favoriteMovie = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    name: { type: String, required: true },
    thumb_url: { type: String },
    poster_url: { type: String },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, default: null },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    avatar: { type: String, default: "" },
    favoriteMovie: { type: [favoriteMovie], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
