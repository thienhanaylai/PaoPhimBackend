const mongoose = require("mongoose");

const WatchHistorySchema = new mongoose.Schema(
  {
    user: {
      //id user
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    slug: {
      //slug của phim
      type: String,
      required: true,
      index: true,
    },
    episodes: [
      //danh sách tập lưu slug
      {
        episode_slug: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Episode",
          required: true,
        },
        watched_at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

WatchHistorySchema.index({ user: 1, movie: 1 }, { unique: true });

module.exports = mongoose.model("WatchHistory", WatchHistorySchema);
