import mongoose from "mongoose";

const episodeItemSchema = new mongoose.Schema(
  {
    name: { type: String },
    slug: { type: String },
    embed: { type: String },
    m3u8: { type: String },
  },
  { _id: false },
);

const episodeServerSchema = new mongoose.Schema(
  {
    serverName: { type: String },
    items: [episodeItemSchema],
  },
  { _id: false },
);

const categoryGroupSchema = new mongoose.Schema(
  {
    groupName: { type: String },
    list: [{ type: String }],
  },
  { _id: false, timestamps: true },
);

const movieSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    slug: { type: String, unique: true },
    originalName: { type: String, default: "" },
    thumbUrl: { type: String, default: "" },
    comments: {
      type: [
        {
          id_user: String,
          content: String,
          current_ep: String,
        },
      ],
    },
    posterUrl: { type: String, default: "" },
    description: { type: String, default: "" },
    totalEpisodes: { type: Number, default: 0 },
    currentEpisode: { type: String, default: "" },
    time: { type: String, default: "" },
    quality: { type: String, default: "" },
    language: { type: String, default: "" },
    director: { type: String, default: "" },
    categories: [categoryGroupSchema],
    episodes: [episodeServerSchema],
    apiModifiedAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model("Movie", movieSchema);
