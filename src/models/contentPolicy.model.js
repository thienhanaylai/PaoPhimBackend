import mongoose from "mongoose";

const entrySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    name: { type: String, default: "" },
    reason: { type: String, maxlength: 300 },
    blockedAt: Date,
  },
  { _id: false },
);

const policySchema = new mongoose.Schema({
  _id: { type: String, default: "main" },
  movies: { type: [entrySchema], default: [] },
  categories: { type: [entrySchema], default: () => [{ slug: "phim-18", name: "Phim 18+" }] },
  countries: { type: [entrySchema], default: () => [{ slug: "viet-nam", name: "Việt Nam" }] },
});

export default mongoose.model("ContentPolicy", policySchema);
