import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import jwt from "jsonwebtoken";
import ContentPolicy from "../src/models/contentPolicy.model.js";
import User from "../src/models/user.model.js";
import FavoriteMovie from "../src/models/favoriteMovie.model.js";
import { isMovieAllowed } from "../src/services/contentPolicy.js";

const policy = {
  movies: [{ slug: "blocked" }],
  categories: [{ slug: "phim-18" }],
  countries: [{ slug: "viet-nam" }],
};
const movie = { slug: "allowed", category: [{ slug: "action" }], country: [{ slug: "my" }] };

test("policy checks movie, all categories and all countries, and rejects missing metadata", () => {
  assert.equal(isMovieAllowed(movie, policy), true);
  assert.equal(isMovieAllowed({ ...movie, slug: "blocked" }, policy), false);
  assert.equal(isMovieAllowed({ ...movie, category: [...movie.category, { slug: "phim-18" }] }, policy), false);
  assert.equal(isMovieAllowed({ ...movie, country: [...movie.country, { slug: "viet-nam" }] }, policy), false);
  assert.equal(isMovieAllowed({ slug: "unknown" }, policy), false);
});

let server;
let base;
const upstreamRequests = [];
let savedFavorites = [];
let upstreamFailure = false;
before(async () => {
  process.env.JWT_SECRET = "test-only-secret";
  process.env.KKPHIM_API_URL = "https://kkphim-test.invalid";
  ContentPolicy.findOneAndUpdate = () => ({ lean: async () => structuredClone(policy) });
  ContentPolicy.updateOne = async (filter, update) => {
    if (update.$push) {
      const [type, entry] = Object.entries(update.$push)[0];
      if (!policy[type].some(item => item.slug === entry.slug)) policy[type].push(entry);
    } else {
      const [type, entry] = Object.entries(update.$pull)[0];
      policy[type] = policy[type].filter(item => item.slug !== entry.slug);
    }
  };
  User.findById = id => ({ select: () => ({ lean: async () => ({ role: id === "admin" ? "admin" : "user" }) }) });
  FavoriteMovie.findOne = () => ({ lean: async () => ({ favoriteMovies: structuredClone(savedFavorites) }) });
  FavoriteMovie.findOneAndUpdate = (filter, update) => ({
    lean: async () => {
      if (update.$addToSet) savedFavorites.push(update.$addToSet.favoriteMovies);
      if (update.$pull) savedFavorites = savedFavorites.filter(item => item.slug !== update.$pull.favoriteMovies.slug);
      return { favoriteMovies: structuredClone(savedFavorites) };
    },
  });
  axios.defaults.adapter = async config => {
    upstreamRequests.push({ baseURL: config.baseURL, url: config.url });
    if (upstreamFailure) throw new Error("KKPhim unavailable");
    let data;
    if (config.url.startsWith("/phim/")) {
      const slug = config.url.split("/").pop();
      data = { status: true, movie: { ...movie, name: "From KKPhim", slug,
        country: [{ slug: slug === "country-blocked" ? "viet-nam" : "my" }] } };
    } else if (config.url === "/the-loai") {
      data = { data: { items: [{ slug: "action" }, { slug: "phim-18" }] } };
    } else {
      data = { data: { items: [movie, { ...movie, slug: "blocked" }, { ...movie, category: [{ slug: "phim-18" }] }] } };
    }
    return { status: 200, statusText: "OK", headers: {}, config, data };
  };
  const { default: app } = await import("../src/app.js");
  server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server?.close());

test("catalog filters lists and taxonomy and rejects direct access", async () => {
  const list = await (await fetch(`${base}/catalog/v1/api/danh-sach/phim-bo`)).json();
  assert.deepEqual(list.data.items.map(item => item.slug), ["allowed"]);
  const categories = await (await fetch(`${base}/catalog/the-loai`)).json();
  assert.deepEqual(categories.data.items.map(item => item.slug), ["action"]);
  assert.equal((await fetch(`${base}/catalog/phim/blocked`)).status, 404);
  assert.equal((await fetch(`${base}/catalog/phim/country-blocked`)).status, 404);
  assert.equal((await fetch(`${base}/catalog/v1/api/the-loai/phim-18`)).status, 404);
  assert.equal((await fetch(`${base}/catalog/not-allowed`)).status, 404);
});

test("admin policy requires a valid token and current admin role", async () => {
  const endpoint = `${base}/admin/content-policy/`;
  assert.equal((await fetch(endpoint)).status, 401);
  const token = id => jwt.sign({ id, role: "admin" }, process.env.JWT_SECRET);
  assert.equal((await fetch(endpoint, { headers: { Authorization: `Bearer ${token("user")}` } })).status, 403);
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token("admin")}` } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).movies[0].slug, "blocked");
});

test("admin can block and unblock a movie; unauthorized writes are rejected", async () => {
  const endpoint = `${base}/admin/content-policy/movies/new-block`;
  const headers = { Authorization: `Bearer ${jwt.sign({ id: "admin" }, process.env.JWT_SECRET)}`, "Content-Type": "application/json" };
  assert.equal((await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{}" })).status, 401);
  assert.equal((await fetch(endpoint, { method: "PUT", headers, body: JSON.stringify({ name: "Test" }) })).status, 200);
  assert.equal((await fetch(`${base}/catalog/phim/new-block`)).status, 404);
  assert.equal((await fetch(endpoint, { method: "DELETE", headers })).status, 200);
  assert.equal(policy.movies.some(item => item.slug === "new-block"), false);
});

test("admin access follows MongoDB even for legacy tokens and client-supplied roles", async () => {
  const endpoint = `${base}/admin/content-policy`;
  const legacy = jwt.sign({ id: "user", role: "admin" }, process.env.JWT_SECRET);
  const headers = { Authorization: `Bearer ${legacy}`, "Content-Type": "application/json" };
  for (const method of ["PUT", "DELETE"]) {
    const response = await fetch(`${endpoint}/movies/blocked`, {
      method, headers, body: JSON.stringify({ role: "admin", name: "Test" }),
    });
    assert.equal(response.status, 403);
  }
  const admin = jwt.sign({ id: "admin" }, process.env.JWT_SECRET);
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${admin}` } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("public catalog and admin search both use the configured KKPhim backend client", async () => {
  upstreamRequests.length = 0;
  assert.equal((await fetch(`${base}/catalog/v1/api/danh-sach/phim-bo`)).status, 200);
  const token = jwt.sign({ id: "admin" }, process.env.JWT_SECRET);
  const response = await fetch(`${base}/admin/content-policy/search?keyword=test`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(upstreamRequests, [
    { baseURL: "https://kkphim-test.invalid", url: "/v1/api/danh-sach/phim-bo" },
    { baseURL: "https://kkphim-test.invalid", url: "/v1/api/tim-kiem" },
  ]);
});

test("resolve only returns current allowed metadata and rejects bad or excessive requests", async () => {
  const endpoint = `${base}/catalog/resolve`;
  const send = slugs => fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slugs }),
  });
  let response = await send(["allowed", "blocked", "country-blocked", "allowed"]);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).movies.map(item => item.slug), ["allowed"]);
  assert.equal((await send(["../bad"])).status, 400);
  assert.equal((await send(Array(51).fill("allowed"))).status, 400);
  upstreamFailure = true;
  response = await send(["allowed"]);
  assert.equal(response.status, 502);
  upstreamFailure = false;
});

test("favorite endpoints enforce ownership, recheck the policy and ignore browser metadata", async () => {
  const headers = { Authorization: `Bearer ${jwt.sign({ id: "owner" }, process.env.JWT_SECRET)}`, "Content-Type": "application/json" };
  const endpoint = `${base}/favorite`;
  assert.equal((await fetch(`${endpoint}/favorite-movie/owner`)).status, 401);
  assert.equal((await fetch(`${endpoint}/favorite-movie/other`, { headers })).status, 403);
  const add = (userId, slug) => fetch(`${endpoint}/add-favorite-movie`, {
    method: "POST", headers, body: JSON.stringify({ userId, movieData: { slug, name: "Untrusted" } }),
  });
  assert.equal((await add("other", "allowed")).status, 403);
  assert.equal((await add("owner", "blocked")).status, 404);
  assert.equal((await add("owner", "allowed")).status, 200);
  assert.equal(savedFavorites[0].name, "From KKPhim");
  policy.movies.push({ slug: "allowed" });
  const response = await fetch(`${endpoint}/favorite-movie/owner`, { headers });
  assert.deepEqual((await response.json()).favoriteMovie, []);
  policy.movies = policy.movies.filter(item => item.slug !== "allowed");
});

test("catalog rejects invalid or uncontrolled query parameters", async () => {
  assert.equal((await fetch(`${base}/catalog/v1/api/danh-sach/phim-bo?limit=1000`)).status, 400);
  assert.equal((await fetch(`${base}/catalog/v1/api/danh-sach/phim-bo?page=1&page=2`)).status, 400);
  assert.equal((await fetch(`${base}/catalog/v1/api/danh-sach/phim-bo?extra=test`)).status, 400);
});

test("admin slug lookup explains group blocks without returning playback links", async () => {
  const headers = { Authorization: `Bearer ${jwt.sign({ id: "admin" }, process.env.JWT_SECRET)}` };
  const url = `${base}/admin/content-policy/search?mode=slug&keyword=`;
  const response = await fetch(url + "country-blocked", { headers });
  assert.deepEqual(await response.json(), [{
    slug: "country-blocked", name: "From KKPhim", categories: ["action"], countries: ["viet-nam"],
  }]);
  assert.equal((await fetch(url + "bad/slug", { headers })).status, 400);
  assert.equal((await fetch(url + "allowed")).status, 401);
});

test("admin notes are bounded, timestamped and private", async () => {
  const headers = { Authorization: `Bearer ${jwt.sign({ id: "admin" }, process.env.JWT_SECRET)}`, "Content-Type": "application/json" };
  const url = `${base}/admin/content-policy/categories/action`;
  const put = reason => fetch(url, { method: "PUT", headers, body: JSON.stringify({ name: "Action", reason }) });
  assert.equal((await put("a".repeat(301))).status, 400);
  const data = await (await put(" internal note ")).json();
  const entry = data.categories.find(item => item.slug === "action");
  assert.equal(entry.reason, "internal note");
  assert.ok(Date.parse(entry.blockedAt));
  const publicData = await (await fetch(`${base}/catalog/the-loai`)).json();
  assert.deepEqual(publicData.data.items, []);
  assert.equal(JSON.stringify(publicData).includes("internal note"), false);
  assert.equal((await fetch(url, { method: "DELETE", headers })).status, 200);
});
