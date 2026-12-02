import express from "express";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import mongoose from "mongoose";

import Order from "../models/Order.js";
import { validateCouponForOrder } from "../controllers/couponController.js";
import { sendOrderEmails } from "../utils/orderEmail.js";
import ShiprocketShipment from "../models/ShiprocketShipment.js";

const router = express.Router();

/* =========================================================
   HELPERS
========================================================= */

const getItemName = (item) =>
  item?.product?.name ||
  item?.productId?.name ||
  item?.name ||
  "UNBOUND Product";

const getItemPrice = (item) =>
  Number(
    item?.price ??
      item?.product?.salePrice ??
      item?.product?.price ??
      item?.productId?.salePrice ??
      item?.productId?.price ??
      0,
  );

const getItemQuantity = (item) => {
  const quantity = Number(item?.quantity || 1);

  return Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
};

const getItemProductId = (item) =>
  item?.product?._id ||
  item?.product?.id ||
  item?.productId?._id ||
  item?.productId?.id ||
  (typeof item?.productId === "string" ? item.productId : "") ||
  item?._id ||
  "";

const getItemImage = (item) => {
  const value =
    item?.product?.images?.[0]?.url ||
    item?.product?.images?.[0] ||
    item?.product?.mainImage ||
    item?.product?.image ||
    item?.productId?.images?.[0]?.url ||
    item?.productId?.images?.[0] ||
    item?.productId?.mainImage ||
    item?.productId?.image ||
    item?.image ||
    "";

  if (!value) return "";

  if (typeof value === "object") {
    return String(value?.url || value?.fileId || value?._id || value?.id || "");
  }

  return String(value);
};

/* =========================================================
   CUSTOMER NORMALIZATION
========================================================= */

const normalizeText = (value = "") =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const normalizeEmail = (value = "") =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const normalizePhone = (value = "") =>
  String(value ?? "")
    .replace(/\D/g, "")
    .trim();

const getCustomerFullName = (order) =>
  [order?.customer?.firstName, order?.customer?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

const normalizeCustomerName = (order) =>
  normalizeText(getCustomerFullName(order));

/* =========================================================
   ORDER NUMBER
========================================================= */

const makeOrderNumber = () => {
  const date = new Date();

  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const time = Date.now().toString().slice(-6);
  const random = Math.floor(100 + Math.random() * 900);

  return `UB${year}${month}${day}-${time}${random}`;
};

/* =========================================================
   CREATE ORDER
   POST /api/orders

   COD:
   No discount + no advance payment.
   Full amount is due on delivery.

   PREPAID:
   40% discount + full Razorpay payment.
========================================================= */

router.post("/", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: "Database is not connected.",
      });
    }

    const {
      cartId = "",
      customer,
      shippingAddress,
      notes = "",
      paymentMethod,
      paymentIntent,
      couponCode = "",
      items = [],
    } = req.body || {};

    // CUSTOMER VALIDATION
    if (
      !customer?.firstName?.trim() ||
      !customer?.lastName?.trim() ||
      !customer?.email?.trim() ||
      !customer?.phone?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Customer details are incomplete.",
      });
    }

    // ADDRESS VALIDATION
    if (
      !shippingAddress?.address?.trim() ||
      !shippingAddress?.city?.trim() ||
      !shippingAddress?.state?.trim() ||
      !String(
        shippingAddress?.pincode || shippingAddress?.postalCode || "",
      ).trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Delivery address is incomplete.",
      });
    }

    // ITEMS VALIDATION
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your bag is empty.",
      });
    }

    // PAYMENT VALIDATION
    const isCOD = paymentMethod === "cod";

    if (
      (isCOD && paymentIntent !== "cod") ||
      (!isCOD &&
        (paymentIntent !== "full_payment" ||
          !["razorpay", "upi", "card"].includes(paymentMethod)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method or payment intent.",
      });
    }

    // NORMALIZE ITEMS
    const normalizedItems = items.map((item) => {
      const price = getItemPrice(item);
      const quantity = getItemQuantity(item);

      return {
        productId: String(getItemProductId(item) || ""),
        name: getItemName(item),
        image: getItemImage(item),
        size: String(item?.size || ""),
        color: String(item?.color || ""),
        quantity,
        price,
        lineTotal: price * quantity,
      };
    });

    // PRICE VALIDATION
    const invalidPrice = normalizedItems.some(
      (item) =>
        !Number.isFinite(item.price) ||
        item.price <= 0 ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0,
    );

    if (invalidPrice) {
      return res.status(400).json({
        success: false,
        message: "One or more products have an invalid price or quantity.",
      });
    }

    // PRODUCT VALIDATION
    const invalidProduct = normalizedItems.some(
      (item) => !String(item.productId || "").trim(),
    );

    if (invalidProduct) {
      return res.status(400).json({
        success: false,
        message: "One or more products are missing product ID.",
      });
    }

    // SUBTOTAL
    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + Number(item.lineTotal || 0),
      0,
    );

    const shipping = subtotal > 499 ? 0 : 40;
    const tax = Math.round(subtotal * 0.05);

    const originalTotal = Math.max(0, subtotal + shipping + tax);

    // COUPON VALIDATION
    let appliedCoupon = null;
    let couponDiscount = 0;

    if (isCOD && String(couponCode || "").trim()) {
      return res.status(400).json({
        success: false,
        message:
          "Coupons and promotional offers are not available with Cash on Delivery.",
      });
    }

    if (!isCOD && String(couponCode || "").trim()) {
      const couponResult = await validateCouponForOrder({
        code: couponCode,
        subtotal,
        paymentMethod: paymentMethod === "razorpay" ? "upi" : paymentMethod,
        email: customer.email,
        phone: customer.phone,
      });

      if (!couponResult?.valid) {
        return res.status(couponResult?.status || 400).json({
          success: false,
          message: couponResult?.message || "Coupon is not valid.",
        });
      }

      appliedCoupon = couponResult.coupon || null;

      couponDiscount = Math.max(0, Number(couponResult.discountAmount || 0));
    }

    // ONLY PREPAID ORDERS RECEIVE THE 40% PROMOTIONAL DISCOUNT.
    const promoPercentage = isCOD ? 0 : 40;

    const promoDiscount = isCOD
      ? 0
      : Math.round(((originalTotal * promoPercentage) / 100) * 100) / 100;

    const totalDiscount = Math.min(
      originalTotal,
      couponDiscount + promoDiscount,
    );

    const total = Math.max(
      0,
      Number((originalTotal - totalDiscount).toFixed(2)),
    );

    // COD ORDERS ARE PLACED WITHOUT AN ONLINE ADVANCE.
    const codAdvanceRequired = false;
    const advancePercentage = 0;
    const advanceAmount = 0;
    const codBalance = isCOD ? total : 0;
    const paymentAmount = isCOD ? 0 : total;

    // CREATE ORDER
    const order = await Order.create({
      orderNumber: makeOrderNumber(),

      cartId: String(cartId || ""),

      customer: {
        firstName: customer.firstName.trim(),
        lastName: customer.lastName.trim(),
        fullName:
          `${customer.firstName.trim()} ${customer.lastName.trim()}`.trim(),
        email: customer.email.trim().toLowerCase(),
        phone: customer.phone.trim(),
      },

      shippingAddress: {
        fullName:
          shippingAddress.fullName?.trim() ||
          `${customer.firstName.trim()} ${customer.lastName.trim()}`.trim(),

        email:
          shippingAddress.email?.trim().toLowerCase() ||
          customer.email.trim().toLowerCase(),

        phone: shippingAddress.phone?.trim() || customer.phone.trim(),

        address: shippingAddress.address.trim(),
        apartment: shippingAddress.apartment?.trim() || "",
        landmark: shippingAddress.landmark?.trim() || "",
        city: shippingAddress.city.trim(),
        state: shippingAddress.state.trim(),

        pincode: String(
          shippingAddress.pincode || shippingAddress.postalCode,
        ).trim(),

        postalCode: String(
          shippingAddress.pincode || shippingAddress.postalCode,
        ).trim(),

        country: shippingAddress.country?.trim() || "India",
      },

      items: normalizedItems,

      subtotal,
      shipping,
      tax,
      originalTotal,
      discount: totalDiscount,
      discountAmount: totalDiscount,
      discountPercentage: promoPercentage,

      discountType: appliedCoupon?.discountType || "promotion",

      discountValue: Number(appliedCoupon?.discountValue || promoPercentage),

      couponCode: appliedCoupon?.code || "",

      total,
      totalPrice: total,

      paymentMethod: isCOD ? "cod" : "razorpay",
      paymentIntent: isCOD ? "cod" : "full_payment",

      paymentStatus: "pending",

      codAdvanceRequired,
      advancePercentage,
      advanceAmount,

      codAdvance: 0,
      codBalance,

      amountPaidNow: 0,
      amountDueAtDelivery: isCOD ? total : 0,
      balanceDueOnDelivery: isCOD ? total : 0,

      orderStatus: isCOD ? "placed" : "pending_payment",
      status: isCOD ? "Placed" : "Pending",

      notes: String(notes || "").trim(),
    });

    // Send confirmation emails immediately for COD orders.
    if (isCOD) {
      try {
        await sendOrderEmails(order);
      } catch (emailError) {
        console.error("COD ORDER EMAIL ERROR:", emailError);
      }
    }

    // RESPONSE
    return res.status(201).json({
      success: true,

      message: isCOD
        ? "Your Cash on Delivery order has been placed successfully."
        : "Order saved. Complete the Razorpay payment to confirm your order.",

      paymentRequired: !isCOD,
      paymentAmount,
      paymentIntent,

      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        customer: order.customer,
        shippingAddress: order.shippingAddress,
        items: order.items,

        subtotal: order.subtotal,
        originalTotal: order.originalTotal,
        shipping: order.shipping,
        tax: order.tax,

        discount: order.discount,
        discountAmount: order.discountAmount,
        discountPercentage: order.discountPercentage,

        couponCode: order.couponCode,

        total: order.total,

        paymentMethod: order.paymentMethod,
        paymentIntent: order.paymentIntent,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,

        codAdvance: order.codAdvance,
        codBalance: order.codBalance,

        amountDueAtDelivery: order.amountDueAtDelivery,
        balanceDueOnDelivery: order.balanceDueOnDelivery,

        paymentAmount,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error("❌ Create order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create order.",
      error: error.message,
    });
  }
});

/* =========================================================
   GET ORDERS
========================================================= */

router.get("/", requireAdmin, async (_req, res) => {
  try {
    const orders = await Order.find().sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("❌ Get orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load orders.",
      error: error.message,
    });
  }
});

/* =========================================================
   BEST SELLERS
   GET /api/orders/best-sellers
========================================================= */

router.get("/best-sellers", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: "Database is not connected.",
      });
    }

    const requestedLimit = Number(req.query.limit || 8);

    const limit = Number.isFinite(requestedLimit)
      ? Math.min(50, Math.max(1, Math.floor(requestedLimit)))
      : 8;

    const bestSellers = await Order.aggregate([
      {
        $match: {
          orderStatus: {
            $in: ["placed", "confirmed", "processing", "shipped", "delivered"],
          },
        },
      },

      {
        $sort: {
          createdAt: -1,
        },
      },

      {
        $unwind: "$items",
      },

      {
        $match: {
          "items.productId": {
            $exists: true,
            $nin: ["", null],
          },
        },
      },

      {
        $group: {
          _id: "$items.productId",

          totalSold: {
            $sum: "$items.quantity",
          },

          totalRevenue: {
            $sum: "$items.lineTotal",
          },

          name: {
            $first: "$items.name",
          },

          image: {
            $first: "$items.image",
          },

          price: {
            $first: "$items.price",
          },

          lastSoldAt: {
            $first: "$createdAt",
          },

          orderIds: {
            $addToSet: "$_id",
          },
        },
      },

      {
        $addFields: {
          orderCount: {
            $size: "$orderIds",
          },
        },
      },

      {
        $sort: {
          totalSold: -1,
          totalRevenue: -1,
          lastSoldAt: -1,
        },
      },

      {
        $limit: limit,
      },

      {
        $project: {
          _id: 0,
          productId: "$_id",
          name: 1,
          image: 1,
          price: 1,
          totalSold: 1,
          totalRevenue: 1,
          orderCount: 1,
          lastSoldAt: 1,
        },
      },
    ]);

    const rankedBestSellers = bestSellers.map((product, index) => ({
      rank: index + 1,
      ...product,
    }));

    return res.status(200).json({
      success: true,
      count: rankedBestSellers.length,
      bestSellers: rankedBestSellers,
    });
  } catch (error) {
    console.error("❌ Best sellers error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load best sellers.",
      error: error.message,
    });
  }
});

/* =========================================================
   DELETE CUSTOMER
   Keep before /:id
========================================================= */

router.delete("/customer", requireAdmin, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: "Database is not connected.",
      });
    }

    const name = normalizeText(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    const phone = normalizePhone(req.body?.phone);

    if (!name && !email && !phone) {
      return res.status(400).json({
        success: false,
        message: "Customer name, email, or phone is required.",
      });
    }

    const allOrders = await Order.find({}).select(
      "_id customer customerName fullName email phone shippingAddress",
    );

    const matchingOrders = allOrders.filter((order) => {
      const orderName =
        normalizeCustomerName(order) ||
        normalizeText(order.customerName || order.fullName);

      const orderEmail = normalizeEmail(
        order.customer?.email || order.email || order.shippingAddress?.email,
      );

      const orderPhone = normalizePhone(
        order.customer?.phone || order.phone || order.shippingAddress?.phone,
      );

      return (
        (name && orderName === name) ||
        (email && orderEmail === email) ||
        (phone && orderPhone === phone)
      );
    });

    if (!matchingOrders.length) {
      return res.status(404).json({
        success: false,
        message: "No orders found for this customer.",
      });
    }

    const ids = matchingOrders.map((order) => order._id);

    const deleted = await Order.deleteMany({
      _id: { $in: ids },
    });

    return res.status(200).json({
      success: true,
      message: "Customer orders deleted successfully.",
      deletedCount: deleted.deletedCount,
    });
  } catch (error) {
    console.error("❌ Delete customer error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete customer orders.",
      error: error.message,
    });
  }
});/* =========================================================
   DELETE SINGLE ORDER
========================================================= */

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findByIdAndDelete(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,

      message: "Order deleted successfully.",

      deletedOrder: {
        _id: order._id,
        orderNumber: order.orderNumber,
        total: order.total,
        customer: order.customer,
      },
    });
  } catch (error) {
    console.error("❌ Delete order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete order.",
      error: error.message,
    });
  }
});

/* =========================================================
   GET SINGLE ORDER
   KEEP THIS AFTER SPECIAL ROUTES
========================================================= */

router.get("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error("❌ Get single order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load order.",
      error: error.message,
    });
  }
});

export default router;