import axios from "axios";

// phimapi.com is the API host documented by KKPhim.
const kkphim = axios.create({
  baseURL: process.env.KKPHIM_API_URL || "https://phimapi.com",
  timeout: 15000,
});

kkphim.interceptors.response.use(undefined, error => {
  const notFound = error.response?.status === 404;
  const safeError = new Error(notFound ? "Không tìm thấy nội dung" : "Không thể kết nối KKPhim");
  safeError.statusCode = notFound ? 404 : 502;
  if (notFound) safeError.response = { status: 404 };
  return Promise.reject(safeError);
});

export default kkphim;
