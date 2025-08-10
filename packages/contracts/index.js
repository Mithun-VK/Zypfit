// packages/contracts/index.js
const Joi = require('joi');

const OrderStatus = ["CREATED","CONFIRMED","READY_FOR_PICKUP","PICKED_UP","IN_TRANSIT","DELIVERED","CANCELLED"];
const DispatchStatus = ["PENDING","ACCEPTED","EXPIRED"];

const GeoPoint = { lat: Joi.number().required(), lng: Joi.number().required(), cityCode: Joi.string().required() };

const User = Joi.object({
  id: Joi.string().required(),
  role: Joi.string().valid('CUSTOMER','STORE','DELIVERY').required(),
  name: Joi.string().required(),
  phone: Joi.string().required()
});

const Store = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  coords: Joi.object(GeoPoint).required(),
  cityCode: Joi.string().required()
});

const Product = Joi.object({
  id: Joi.string().required(),
  storeId: Joi.string().required(),
  title: Joi.string().required(),
  price: Joi.number().precision(2).required(),
  stock: Joi.number().integer().min(0).required()
});

const OrderItem = Joi.object({
  productId: Joi.string().required(),
  qty: Joi.number().integer().min(1).required(),
  price: Joi.number().precision(2).required()
});

const Order = Joi.object({
  id: Joi.string().required(),
  code: Joi.string().required(),
  customerId: Joi.string().required(),
  storeId: Joi.string().required(),
  items: Joi.array().items(OrderItem).min(1).required(),
  status: Joi.string().valid(...OrderStatus).required(),
  coords: Joi.object(GeoPoint).required(),
  address: Joi.string().required(),
  partnerId: Joi.string().allow(null),
  createdAt: Joi.date().required(),
  updatedAt: Joi.date().required(),
  cancelReason: Joi.string().allow(null)
});

const DeliveryPartner = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  phone: Joi.string().required(),
  coords: Joi.object(GeoPoint).required(),
  online: Joi.boolean().required()
});

const DispatchInvite = Joi.object({
  id: Joi.string().required(),
  orderId: Joi.string().required(),
  partnerId: Joi.string().required(),
  status: Joi.string().valid(...DispatchStatus).required(),
  expiresAt: Joi.date().required()
});

module.exports = {
  OrderStatus,
  DispatchStatus,
  schemas: { User, Store, Product, OrderItem, Order, DeliveryPartner, DispatchInvite, GeoPoint }
};
