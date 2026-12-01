import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    // =====================================================
    // CUSTOMER INFORMATION
    // =====================================================

    customerName: {
      type: String,
      default: "",
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },

    // =====================================================
    // DELIVERY ADDRESS
    // =====================================================

    address: {
      type: String,
      default: "",
      trim: true,
    },

    landmark: {
      type: String,
      default: "",
      trim: true,
    },

    city: {
      type: String,
      default: "",
      trim: true,
    },

    state: {
      type: String,
      default: "",
      trim: true,
    },

    pincode: {
      type: String,
      default: "",
      trim: true,
    },

    country: {
      type: String,
      default: "India",
      trim: true,
    },

    // =====================================================
    // PAYMENT
    // =====================================================

    paymentMethod: {
      type: String,
      default: "cod",
      trim: true,
    },

    // =====================================================
    // ORDER PRODUCTS
    // =====================================================
    // Supports normal products and Custom Lab hoodies.
    //
    // Custom hoodie items can contain:
    // - productId
    // - name
    // - image
    // - size
    // - color
    // - quantity
    // - price
    // - lineTotal
    // - customDesign
    //
    // customDesign contains:
    // - isCustom
    // - colourId
    // - colourName
    // - colourHex
    // - frontImage
    // - backImage
    // - artworkUrl
    // - artworkName
    // - artworkPosition
    // - previewSide
    //
    // Mixed array preserves all these properties without
    // removing existing order item fields.

    items: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    // =====================================================
    // ORDER AMOUNTS
    // =====================================================

    subtotal: {
      type: Number,
      default: 0,
    },

    shipping: {
      type: Number,
      default: 0,
    },

    tax: {
      type: Number,
      default: 0,
    },

    total: {
      type: Number,
      default: 0,
    },

    // =====================================================
    // ORDER STATUS
    // =====================================================

    orderStatus: {
      type: String,
      default: "Placed",
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

// =====================================================
// ORDER MODEL
// =====================================================

const Order = mongoose.model("Order", orderSchema);

export default Order;
