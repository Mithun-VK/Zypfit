// apps/customer/src/services/feedService.js
import axios from "axios";
import Constants from "expo-constants";

const BACKEND_URL =
  Constants?.expoConfig?.extra?.BACKEND_URL ||
  Constants?.manifest?.extra?.BACKEND_URL ||
  "http://localhost:5001";

const API = axios.create({ baseURL: BACKEND_URL });

export const getFeed = (params = {}) =>
  API.get("/feed", { params }); // { q, category, page, limit, sort }

export const likeItem = (id) =>
  API.post(`/feed/${id}/like`);
