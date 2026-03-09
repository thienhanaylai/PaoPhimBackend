import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.EXTERNAL_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(config => {
  if (process.env.EXTERNAL_API_KEY) {
    config.params = {
      ...config.params,
      api_key: process.env.EXTERNAL_API_KEY,
    };
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response.data,
  error => {
    const message = error.response?.data?.message || error.message;
    const err = new Error(message);
    err.statusCode = error.response?.status || 500;
    return Promise.reject(err);
  },
);

export default apiClient;
