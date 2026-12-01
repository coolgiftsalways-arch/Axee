import express from "express";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import Order from "../models/Order.js";
import { sendOrderEmails } from "../utils/orderEmail.js";

const router = express.Router();

/* =========================================================
   PAYMENT CONFIGURATION
========================================================= */

const COD_ADVANCE = 99;

/* =========================================================
   RAZORPAY INSTANCE
========================================================= */

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured.");
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

/* =========================================================
   GET RAZORPAY KEY
   GET /api/payments/key
========================================================= */

router.get("/key", (req, res) => {
  const key = process.env.RAZORPAY_KEY_ID;

  if (!key) {
    return res.status(500).json({
      success: false,
      message: "Razorpay Key ID is not configured.",
    });
  }

  return res.status(200).json({
    success: true,
    key,
  });
});

/* =========================================================
   GET EXPECTED PAYMENT AMOUNT
========================================================= */

const getExpectedPayment = (order) => {
  if (order.paymentIntent === "cod_advance") {
    if (order.paymentMethod !== "cod") {
      throw new Error("Invalid COD payment configuration.");
    }

    const advance = Number(order.codAdvance || COD_ADVANCE);

    if (advance !== COD_ADVANCE) {
      throw new Error("Invalid COD advance amount.");
    }

    if (Number(order.total) <= advance) {
      throw new Error("Order total must be greater than the COD advance.");
    }

    return advance;
  }

  if (order.paymentIntent === "full_payment") {
    if (order.paymentMethod === "cod") {
      throw new Error("Invalid prepaid payment configuration.");
    }

    return Number(order.total);
  }

  throw new Error("Invalid payment intent.");
};

/* =========================================================
   CREATE RAZORPAY ORDER

   POST /api/payments/create-order

   COD:
   Razorpay amount = ₹99

   PREPAID:
   Razorpay amount = complete discounted total
========================================================= */

router.post("/create-order", async (req, res) => {
  try {
    const { amount, receipt, notes = {} } = req.body || {};

    /* ===============================================
       INTERNAL ORDER VALIDATION
    =============================================== */

    const internalOrderId = String(notes?.internalOrderId || "");

    if (!internalOrderId) {
      return res.status(400).json({
        success: false,
        message: "Internal order ID is required.",
      });
    }

    const internalOrder = await Order.findById(internalOrderId);

    if (!internalOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (internalOrder.orderStatus !== "pending_payment") {
      return res.status(400).json({
        success: false,
        message: "Order is not awaiting payment.",
      });
    }

    if (internalOrder.paymentStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This order has already been paid.",
      });
    }

    /* ===============================================
       DETERMINE SERVER-SIDE AMOUNT
    =============================================== */

    const expectedAmount = getExpectedPayment(internalOrder);

    if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount.",
      });
    }

    if (
      !Number.isFinite(Number(amount)) ||
      Math.round(Number(amount) * 100) !== Math.round(expectedAmount * 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount does not match the order.",
      });
    }

    /* ===============================================
       RAZORPAY INSTANCE
    =============================================== */

    const razorpay = getRazorpay();

    /* ===============================================
       CREATE RAZORPAY ORDER
    =============================================== */

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(expectedAmount * 100),

      currency: "INR",

      receipt: String(
        receipt || internalOrder.orderNumber || `unbound_${Date.now()}`,
      ).slice(0, 40),

      notes: {
        internalOrderId: String(internalOrder._id),

        orderNumber: String(internalOrder.orderNumber || ""),

        paymentIntent: String(internalOrder.paymentIntent || ""),
      },
    });

    /* ===============================================
       SAVE RAZORPAY ORDER ID
    =============================================== */

    internalOrder.razorpayOrderId = razorpayOrder.id;

    await internalOrder.save();

    console.log("RAZORPAY ORDER CREATED:", {
      razorpayOrderId: razorpayOrder.id,
      internalOrderId: internalOrder._id,
      amount: expectedAmount,
      paymentIntent: internalOrder.paymentIntent,
    });

    return res.status(200).json({
      success: true,

      order: razorpayOrder,

      amount: expectedAmount,

      internalOrderId: internalOrder._id,
    });
  } catch (error) {
    console.error("RAZORPAY CREATE ORDER ERROR:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,

      message:
        error?.error?.description ||
        error?.message ||
        "Could not create Razorpay order.",
    });
  }
});

/* =========================================================
   VERIFY RAZORPAY PAYMENT

   POST /api/payments/verify

   COD:
   Mark advance as paid.
   Keep remaining balance due on delivery.

   PREPAID:
   Mark full payment as paid.
========================================================= */

router.post("/verify", async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body || {};

    /* ===============================================
       VALIDATION
    =============================================== */

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification data is incomplete.",
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Razorpay secret is not configured.",
      });
    }

    /* ===============================================
       VERIFY SIGNATURE
    =============================================== */

    const body = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    let receivedBuffer;

    try {
      receivedBuffer = Buffer.from(String(razorpay_signature), "hex");
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Razorpay payment signature.",
      });
    }

    /* ===============================================
       FIND INTERNAL ORDER
    =============================================== */

    const internalOrder = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
    });

    if (!internalOrder) {
      return res.status(404).json({
        success: false,
        message: "Linked order not found.",
      });
    }

    /* ===============================================
       CHECK EXISTING PAYMENT
    =============================================== */

    if (
      internalOrder.razorpayPaymentId === razorpay_payment_id &&
      ["paid", "partially_paid"].includes(internalOrder.paymentStatus)
    ) {
      return res.status(200).json({
        success: true,
        message: "Payment was already verified.",

        order: {
          _id: internalOrder._id,
          orderNumber: internalOrder.orderNumber,
          total: internalOrder.total,
          paymentStatus: internalOrder.paymentStatus,
          orderStatus: internalOrder.orderStatus,
          codBalance: internalOrder.codBalance,
          amountDueAtDelivery: internalOrder.amountDueAtDelivery,
        },
      });
    }

    if (internalOrder.orderStatus !== "pending_payment") {
      return res.status(400).json({
        success: false,
        message: "Order is not awaiting payment.",
      });
    }

    /* ===============================================
       VERIFY GATEWAY PAYMENT
    =============================================== */

    const razorpay = getRazorpay();

    const gatewayPayment = await razorpay.payments.fetch(razorpay_payment_id);

    const expectedAmount = getExpectedPayment(internalOrder);

    if (
      gatewayPayment.order_id !== razorpay_order_id ||
      gatewayPayment.status !== "captured" ||
      gatewayPayment.currency !== "INR" ||
      Number(gatewayPayment.amount) !== Math.round(expectedAmount * 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount or capture status does not match the order.",
      });
    }

    /* ===============================================
       UPDATE ORDER AFTER SUCCESSFUL PAYMENT
    =============================================== */

    internalOrder.razorpayPaymentId = razorpay_payment_id;

    internalOrder.amountPaidNow = expectedAmount;

    internalOrder.orderStatus = "placed";

    if (internalOrder.paymentIntent === "cod_advance") {
      const remainingBalance = Math.max(
        0,
        Number(internalOrder.total) - expectedAmount,
      );

      internalOrder.codAdvance = expectedAmount;

      internalOrder.codBalance = remainingBalance;

      internalOrder.amountDueAtDelivery = remainingBalance;

      internalOrder.balanceDueOnDelivery = remainingBalance;

      internalOrder.paymentStatus = "partially_paid";
    } else {
      internalOrder.codAdvance = 0;

      internalOrder.codBalance = 0;

      internalOrder.amountDueAtDelivery = 0;

      internalOrder.balanceDueOnDelivery = 0;

      internalOrder.paymentStatus = "paid";
    }

    await internalOrder.save();

    /* ===============================================
       SEND ORDER EMAILS
    =============================================== */

    try {
      await sendOrderEmails(internalOrder);
    } catch (emailError) {
      console.error("ORDER EMAIL ERROR:", emailError);
    }

    /* ===============================================
       SUCCESS RESPONSE
    =============================================== */

    console.log("PAYMENT VERIFIED:", {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      internalOrderId: internalOrder._id,
      paymentStatus: internalOrder.paymentStatus,
      orderStatus: internalOrder.orderStatus,
    });

    return res.status(200).json({
      success: true,

      message: "Payment verified successfully.",

      paymentId: razorpay_payment_id,

      razorpayOrderId: razorpay_order_id,

      order: {
        _id: internalOrder._id,

        orderNumber: internalOrder.orderNumber,

        total: internalOrder.total,

        amountPaidNow: internalOrder.amountPaidNow,

        codAdvance: internalOrder.codAdvance,

        codBalance: internalOrder.codBalance,

        amountDueAtDelivery: internalOrder.amountDueAtDelivery,

        paymentStatus: internalOrder.paymentStatus,

        orderStatus: internalOrder.orderStatus,
      },
    });
  } catch (error) {
    console.error("RAZORPAY VERIFICATION ERROR:", error);

    return res.status(500).json({
      success: false,

      message: error?.message || "Payment verification failed.",
    });
  }
});

export default router;
