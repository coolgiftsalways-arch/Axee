import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    firstName: { type: String, default: "", trim: true },
    lastName: { type: String, default: "", trim: true },
    fullName: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    phone: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    apartment: { type: String, default: "", trim: true },
    landmark: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    pincode: { type: String, default: "", trim: true },
    postalCode: { type: String, default: "", trim: true },
    country: { type: String, default: "India", trim: true },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    cartId: {
      type: String,
      default: "",
      trim: true,
    },

    customer: {
      type: customerSchema,
      default: () => ({}),
    },

    customerName: { type: String, default: "", trim: true },
    fullName: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },

    shippingAddress: {
      type: shippingAddressSchema,
      default: () => ({}),
    },

    address: { type: String, default: "", trim: true },
    apartment: { type: String, default: "", trim: true },
    landmark: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    pincode: { type: String, default: "", trim: true },
    postalCode: { type: String, default: "", trim: true },
    country: { type: String, default: "India", trim: true },

    paymentMethod: {
      type: String,
      default: "cod",
      trim: true,
      lowercase: true,
    },

    paymentIntent: {
      type: String,
      enum: ["cod_advance", "full_payment", ""],
      default: "",
    },

    paymentStatus: {
      type: String,
      default: "pending",
      trim: true,
      lowercase: true,
    },

    razorpayOrderId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    razorpayPaymentId: {
      type: String,
      default: "",
      trim: true,
    },

    items: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    orderItems: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    subtotal: { type: Number, default: 0, min: 0 },
    itemsPrice: { type: Number, default: 0, min: 0 },

    shipping: { type: Number, default: 0, min: 0 },
    shippingPrice: { type: Number, default: 0, min: 0 },

    tax: { type: Number, default: 0, min: 0 },
    taxPrice: { type: Number, default: 0, min: 0 },

    originalTotal: { type: Number, default: 0, min: 0 },

    discount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },

    discountPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    discountType: { type: String, default: "", trim: true },
    discountValue: { type: Number, default: 0, min: 0 },

    couponCode: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },

    total: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, default: 0, min: 0 },

    // COD advance payment details
    codAdvanceRequired: {
      type: Boolean,
      default: false,
    },

    advancePercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    advanceAmount: { type: Number, default: 0, min: 0 },
    codAdvance: { type: Number, default: 0, min: 0 },
    codBalance: { type: Number, default: 0, min: 0 },

    amountPaidNow: { type: Number, default: 0, min: 0 },

    amountDueAtDelivery: {
      type: Number,
      default: 0,
      min: 0,
    },

    balanceDueOnDelivery: {
      type: Number,
      default: 0,
      min: 0,
    },

    orderStatus: {
      type: String,
      default: "pending_payment",
      trim: true,
      lowercase: true,
    },

    status: {
      type: String,
      default: "Pending",
      trim: true,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    minimize: false,
  },
);

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
