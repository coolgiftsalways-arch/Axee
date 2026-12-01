import mongoose from "mongoose";

/* =========================================================
   CUSTOM DESIGN SCHEMA
========================================================= */

const customDesignSchema = new mongoose.Schema(
  {
    isCustom: {
      type: Boolean,
      default: false,
    },

    colourId: {
      type: String,
      default: "",
    },

    colourName: {
      type: String,
      default: "",
    },

    colourHex: {
      type: String,
      default: "",
    },

    frontImage: {
      type: String,
      default: "",
    },

    backImage: {
      type: String,
      default: "",
    },

    artworkUrl: {
      type: String,
      default: "",
    },

    artworkName: {
      type: String,
      default: "",
    },

    artworkPosition: {
      x: {
        type: Number,
        default: 50,
      },

      y: {
        type: Number,
        default: 49,
      },

      scale: {
        type: Number,
        default: 22,
      },
    },

    previewSide: {
      type: String,
      enum: ["front", "back"],
      default: "front",
    },
  },
  {
    _id: false,
  },
);

/* =========================================================
   CART ITEM SCHEMA
========================================================= */

const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      default: "",
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    image: {
      type: String,
      default: "",
    },

    size: {
      type: String,
      required: true,
    },

    color: {
      type: String,
      default: "",
    },

    quantity: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },

    // Custom Lab details
    customDesign: {
      type: customDesignSchema,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

/* =========================================================
   CART SCHEMA
========================================================= */

const cartSchema = new mongoose.Schema(
  {
    cartId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

/* =========================================================
   MODEL
========================================================= */

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
