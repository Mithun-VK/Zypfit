import axios from "axios";
import { getApiBaseURL } from "../config/net";

const http = axios.create({
  baseURL: getApiBaseURL(),
  timeout: 15000,
});

http.interceptors.request.use((cfg) => {
  // console.log("[API] →", cfg.method?.toUpperCase(), cfg.baseURL + cfg.url, cfg.params || cfg.data || {});
  return cfg;
});
http.interceptors.response.use(
  (res) => res,
  (err) => {
    const base = getApiBaseURL();
    console.warn("API Network Error →", base, "|", err?.message);
    return Promise.reject(err);
  }
);

export default http;
