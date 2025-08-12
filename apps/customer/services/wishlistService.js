import { get as apiGet, post as apiPost } from "./api";

export function fetchWishlist(customerId) {
  return apiGet("/wishlist", { params: { customerId } }); // { ids, items, count }
}

export function toggleWishlist(customerId, productId) {
  return apiPost(`/wishlist/${customerId}`, { productId, action: "toggle" });
}

export function addWishlist(customerId, productId) {
  return apiPost(`/wishlist/${customerId}`, { productId, action: "add" });
}

export function removeWishlist(customerId, productId) {
  return apiPost(`/wishlist/${customerId}`, { productId, action: "remove" });
}
