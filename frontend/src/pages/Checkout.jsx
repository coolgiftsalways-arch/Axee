import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import getCartId from "../utils/cartId";
import "../styles/checkout.css";

import {
  FaCreditCard,
  FaMoneyBillWave,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaLock,
  FaArrowLeft,
  FaShoppingBag,
  FaTruck,
  FaShieldAlt,
  FaChevronRight,
  FaTag,
} from "react-icons/fa";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const COD_ADVANCE = 99;
const COD_DISCOUNT_RATE = 0.25;
const PREPAID_DISCOUNT_RATE = 0.4;

// Resolve image URLs from the correct server.
// Custom Lab mockups live in frontend/public/Img, while uploaded
// artwork and product images are served by the backend.
const getImageUrl = (image) => {
  if (!image || typeof image !== "string") return "";

  const source = image.trim();
  if (!source) return "";

  // Keep absolute, data, and blob URLs unchanged.
  if (/^(https?:\/\/|data:|blob:)/i.test(source)) {
    return source;
  }

  // Vite serves files inside frontend/public from the site root.
  if (source.startsWith("/Img/") || source.startsWith("Img/")) {
    return source.startsWith("/") ? source : `/${source}`;
  }

  // Files uploaded to the backend are served by Express.
  if (source.startsWith("/product-images/")) {
    return `${API_URL}${source}`;
  }

  // Other root-relative backend assets.
  if (source.startsWith("/")) {
    return `${API_URL}${source}`;
  }

  return `${API_URL}/${source}`;
};

export default function Checkout() {
  const navigate = useNavigate();

  // =====================================================
  // STATE
  // =====================================================

  const [loading, setLoading] = useState(false);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartError, setCartError] = useState("");

  const [cartItems, setCartItems] = useState([]);

  const [formData, setFormData] = useState({
    fullName: "",
    phoneNumber: "",
    altPhoneNumber: "",
    email: "",
    address: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
    paymentMethod: "razorpay",
  });

  // =====================================================
  // FETCH CART
  // =====================================================

  useEffect(() => {
    const fetchCart = async () => {
      try {
        setCartLoading(true);
        setCartError("");

        const cartId = getCartId();

        if (!cartId) {
          throw new Error(
            "Your cart ID is missing. Please return to your bag and try again.",
          );
        }

        // The backend route is GET /api/cart/:cartId.
        // Pass the cart ID in the URL path, not as a query parameter.
        const response = await axios.get(
          `${API_URL}/api/cart/${encodeURIComponent(cartId)}`,
        );

        const data = response.data;

        // Support the cart response shapes used by the backend.
        const items = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.cart?.items)
              ? data.cart.items
              : Array.isArray(data?.cart)
                ? data.cart
                : [];

        setCartItems(items);

        console.log("CHECKOUT CART:", items);
      } catch (error) {
        console.error("CHECKOUT CART ERROR:", error);

        setCartItems([]);
        setCartError(
          error.response?.data?.message ||
            "Unable to load your cart. Please try again.",
        );
      } finally {
        setCartLoading(false);
      }
    };

    fetchCart();
  }, []);

  // =====================================================
  // FORM INPUT
  // =====================================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    let nextValue = value;

    if (name === "phoneNumber" || name === "altPhoneNumber") {
      nextValue = value.replace(/\D/g, "").slice(0, 10);
    }

    if (name === "pincode") {
      nextValue = value.replace(/\D/g, "").slice(0, 6);
    }

    setFormData((prev) => ({
      ...prev,
      [name]: nextValue,
    }));
  };

  // =====================================================
  // PAYMENT METHOD
  // =====================================================

  const handlePaymentChange = (method) => {
    setFormData((prev) => ({
      ...prev,
      paymentMethod: method,
    }));
  };

  // =====================================================
  // CART CALCULATIONS
  // =====================================================

  const subtotal = cartItems.reduce((sum, item) => {
    const quantity = Number(item.quantity ?? item.qty ?? 1);
    const price = Number(item.price || 0);

    return sum + price * quantity;
  }, 0);

  const shipping = subtotal > 499 ? 0 : 40;

  const tax = Math.round(subtotal * 0.05);

  const originalTotal = subtotal + shipping + tax;

  // Online payment: 40% off. COD: 25% off + ₹99 advance.
  const discountRate =
    formData.paymentMethod === "cod"
      ? COD_DISCOUNT_RATE
      : PREPAID_DISCOUNT_RATE;

  const discount = Math.round(originalTotal * discountRate * 100) / 100;
  const total = Math.max(0, Math.round((originalTotal - discount) * 100) / 100);

  const codAdvance =
    formData.paymentMethod === "cod" ? Math.min(COD_ADVANCE, total) : 0;
  const codBalance = Math.max(0, Math.round((total - codAdvance) * 100) / 100);
  const amountPayableNow =
    formData.paymentMethod === "cod" ? codAdvance : total;

  // =====================================================
  // CREATE ORDER ITEMS
  // =====================================================

  const createOrderItems = () => {
    return cartItems.map((item) => {
      const quantity = Number(item.quantity ?? item.qty ?? 1);
      const price = Number(item.price || 0);

      return {
        productId: String(item.productId || item.id || ""),

        name: item.name || "Product",

        image: item.image || "",

        qty: quantity,
        quantity,

        price,

        lineTotal: price * quantity,

        size: item.size || "",
        color: item.color || "",
        category: item.category || "",

        // Preserve complete Custom Lab information.
        customDesign: item.customDesign
          ? {
              ...item.customDesign,

              artworkPosition: item.customDesign.artworkPosition
                ? {
                    ...item.customDesign.artworkPosition,
                  }
                : null,
            }
          : null,
      };
    });
  };

  // =====================================================
  // CREATE ORDER DATA
  // =====================================================

  const createOrderData = (orderItems) => ({
    customerName: formData.fullName,
    fullName: formData.fullName,

    phone: formData.phoneNumber,
    email: formData.email,

    address: formData.address,
    landmark: formData.landmark,
    city: formData.city,
    state: formData.state,
    pincode: formData.pincode,
    postalCode: formData.pincode,

    country: "India",

    shippingAddress: {
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phoneNumber,
      address: formData.address,
      landmark: formData.landmark,
      city: formData.city,
      state: formData.state,
      postalCode: formData.pincode,
      pincode: formData.pincode,
      country: "India",
    },

    // Both fields are retained for compatibility.
    orderItems,
    items: orderItems,

    paymentMethod: formData.paymentMethod,

    itemsPrice: subtotal,
    subtotal,

    shippingPrice: shipping,
    shipping,

    taxPrice: tax,
    tax,

    totalPrice: total,
    total,
    discount,
    discountPercentage: discountRate * 100,
    originalTotal,
    codAdvance: formData.paymentMethod === "cod" ? codAdvance : 0,
    codBalance: formData.paymentMethod === "cod" ? codBalance : 0,
    amountPaidNow: amountPayableNow,
    amountDueAtDelivery: formData.paymentMethod === "cod" ? codBalance : 0,
    paymentStatus:
      formData.paymentMethod === "cod" ? "advance_pending" : "pending",
  });

  // =====================================================
  // FORM VALIDATION
  // =====================================================

  const validateForm = () => {
    const requiredFields = [
      "fullName",
      "phoneNumber",
      "email",
      "address",
      "landmark",
      "city",
      "state",
      "pincode",
    ];

    const hasEmptyField = requiredFields.some(
      (field) => !String(formData[field] || "").trim(),
    );

    if (hasEmptyField) {
      alert("Please fill all required fields.");
      return false;
    }

    if (!/^[6-9]\d{9}$/.test(formData.phoneNumber)) {
      alert("Please enter a valid 10-digit mobile number.");
      return false;
    }

    if (
      formData.altPhoneNumber &&
      !/^[6-9]\d{9}$/.test(formData.altPhoneNumber)
    ) {
      alert("Please enter a valid alternate mobile number.");
      return false;
    }

    if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      alert("Please enter a valid email address.");
      return false;
    }

    if (!/^\d{6}$/.test(formData.pincode)) {
      alert("Please enter a valid 6-digit pincode.");
      return false;
    }

    return true;
  };

  // =====================================================
  // SUBMIT CHECKOUT
  // =====================================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (cartLoading) {
      alert("Please wait while your cart is loading.");
      return;
    }

    if (!cartItems.length) {
      alert("Your cart is empty.");
      return;
    }

    if (!validateForm()) return;

    if (!formData.paymentMethod) {
      alert("Please select a payment method.");
      return;
    }

    setLoading(true);

    try {
      localStorage.setItem("checkoutData", JSON.stringify(formData));

      const orderItems = createOrderItems();

      if (!orderItems.length) {
        throw new Error("No products found in your cart.");
      }

      const missingProduct = orderItems.find((item) => !item.productId);

      if (missingProduct) {
        throw new Error(`Product ID missing for ${missingProduct.name}.`);
      }

      const orderData = createOrderData(orderItems);

      console.log("ORDER DATA:", orderData);
      console.log("ORDER ITEMS:", orderItems);

      // =================================================
      // CASH ON DELIVERY
      // =================================================

      if (formData.paymentMethod === "cod") {
        // Collect the ₹99 advance through the payment page first.
        // The order should only be created after payment succeeds.
        const codPaymentData = {
          ...orderData,
          paymentMethod: "cod",
          paymentIntent: "cod_advance",
          paymentAmount: codAdvance,
          amountPaidNow: codAdvance,
          amountDueAtDelivery: codBalance,
          codAdvance,
          codBalance,
          discountPercentage: 25,
        };

        localStorage.setItem("pendingOrder", JSON.stringify(codPaymentData));
        localStorage.setItem("checkoutPaymentMode", "cod_advance");
        navigate("/payment");
        return;
      }

      // =================================================
      // RAZORPAY
      // =================================================

      if (formData.paymentMethod === "razorpay") {
        const prepaidPaymentData = {
          ...orderData,
          paymentMethod: "razorpay",
          paymentIntent: "full_payment",
          paymentAmount: total,
          amountPaidNow: total,
          amountDueAtDelivery: 0,
          discountPercentage: 40,
        };

        localStorage.setItem(
          "pendingOrder",
          JSON.stringify(prepaidPaymentData),
        );
        localStorage.setItem("checkoutPaymentMode", "full_payment");
        navigate("/payment");
        return;
      }
    } catch (error) {
      console.error("ORDER PLACEMENT ERROR:", error);
      console.error("SERVER RESPONSE:", error.response?.data);

      alert(
        error.response?.data?.message ||
          error.message ||
          "Something went wrong while placing your order.",
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // LOADING
  // =====================================================

  if (cartLoading) {
    return (
      <div className="ax-checkout-page">
        <div className="ax-checkout-orb ax-checkout-orb-one" />

        <div className="ax-checkout-shell">
          <div className="ax-checkout-loading">
            <i />
            <span>PREPARING YOUR CHECKOUT...</span>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // EMPTY CART
  // =====================================================

  if (!cartItems.length) {
    return (
      <div className="ax-checkout-page">
        <div className="ax-checkout-orb ax-checkout-orb-one" />

        <div className="ax-checkout-shell">
          <div className="ax-checkout-empty">
            <FaShoppingBag size={28} />

            <p>{cartError || "YOUR BAG IS CURRENTLY EMPTY."}</p>

            <button onClick={() => navigate("/cart")}>
              <FaArrowLeft />
              RETURN TO BAG
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // MAIN CHECKOUT
  // =====================================================

  return (
    <div className="ax-checkout-page">
      <div className="ax-checkout-orb ax-checkout-orb-one" />
      <div className="ax-checkout-orb ax-checkout-orb-two" />

      <div className="ax-checkout-shell">
        {/* HEADER */}

        <div className="ax-checkout-heading">
          <button
            type="button"
            className="ax-checkout-back"
            onClick={() => navigate("/cart")}
          >
            <FaArrowLeft />
            BACK TO BAG
          </button>

          <div className="ax-checkout-title-wrap">
            <span className="ax-checkout-index">UNBOUND / CHECKOUT / 01</span>

            <h1>CHECKOUT</h1>

            <p>
              Almost yours. Complete your details and get ready to wear the
              unknown.
            </p>
          </div>

          <div className="ax-checkout-secure">
            <FaLock />
            SECURE CHECKOUT
          </div>
        </div>

        {/* MAIN GRID */}

        <div className="ax-checkout-grid">
          {/* LEFT SIDE - FORM */}

          <form
            id="checkout-form"
            className="ax-checkout-form"
            onSubmit={handleSubmit}
          >
            {/* CUSTOMER INFORMATION */}

            <section className="ax-checkout-card">
              <div className="ax-checkout-card-head">
                <div>
                  <span>01</span>
                  <h2>CONTACT INFORMATION</h2>
                </div>

                <FaMapMarkerAlt />
              </div>

              <div className="ax-checkout-fields ax-checkout-fields-two">
                <label className="ax-checkout-field">
                  <span>FULL NAME *</span>

                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="Your full name"
                    autoComplete="name"
                    required
                  />
                </label>

                <label className="ax-checkout-field">
                  <span>EMAIL ADDRESS *</span>

                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </label>

                <label className="ax-checkout-field">
                  <span>PHONE NUMBER *</span>

                  <div className="ax-checkout-phone">
                    <b>+91</b>

                    <input
                      type="tel"
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleChange}
                      placeholder="10-digit mobile number"
                      inputMode="numeric"
                      autoComplete="tel"
                      required
                    />
                  </div>
                </label>

                <label className="ax-checkout-field">
                  <span>ALTERNATE PHONE</span>

                  <div className="ax-checkout-phone">
                    <b>+91</b>

                    <input
                      type="tel"
                      name="altPhoneNumber"
                      value={formData.altPhoneNumber}
                      onChange={handleChange}
                      placeholder="Optional"
                      inputMode="numeric"
                    />
                  </div>
                </label>
              </div>
            </section>

            {/* DELIVERY ADDRESS */}

            <section className="ax-checkout-card">
              <div className="ax-checkout-card-head">
                <div>
                  <span>02</span>
                  <h2>DELIVERY ADDRESS</h2>
                </div>

                <FaTruck />
              </div>

              <div className="ax-checkout-fields">
                <label className="ax-checkout-field">
                  <span>FULL ADDRESS *</span>

                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="House number, street, area..."
                    autoComplete="street-address"
                    required
                  />
                </label>

                <div className="ax-checkout-fields ax-checkout-fields-two ax-checkout-nested-fields">
                  <label className="ax-checkout-field">
                    <span>LANDMARK *</span>

                    <input
                      type="text"
                      name="landmark"
                      value={formData.landmark}
                      onChange={handleChange}
                      placeholder="Nearby landmark"
                      required
                    />
                  </label>

                  <label className="ax-checkout-field">
                    <span>CITY *</span>

                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="Your city"
                      autoComplete="address-level2"
                      required
                    />
                  </label>

                  <label className="ax-checkout-field">
                    <span>STATE *</span>

                    <input
                      type="text"
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      placeholder="Your state"
                      autoComplete="address-level1"
                      required
                    />
                  </label>

                  <label className="ax-checkout-field">
                    <span>PINCODE *</span>

                    <input
                      type="text"
                      name="pincode"
                      value={formData.pincode}
                      onChange={handleChange}
                      placeholder="6-digit pincode"
                      maxLength={6}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      required
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* PAYMENT METHOD */}

            <section className="ax-checkout-card">
              <div className="ax-checkout-card-head">
                <div>
                  <span>03</span>
                  <h2>PAYMENT METHOD</h2>
                </div>

                <FaLock />
              </div>

              <div className="ax-checkout-payment-list">
                <button
                  type="button"
                  className={`ax-checkout-payment-option ${
                    formData.paymentMethod === "razorpay" ? "active" : ""
                  }`}
                  onClick={() => handlePaymentChange("razorpay")}
                >
                  <span className="ax-checkout-payment-radio">
                    <i />
                  </span>

                  <span className="ax-checkout-payment-icon">
                    <FaCreditCard />
                  </span>

                  <span className="ax-checkout-payment-copy">
                    <strong>PAY ONLINE — SAVE 40%</strong>

                    <small>Pay in full now · UPI, Cards & Net Banking</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={`ax-checkout-payment-option ${
                    formData.paymentMethod === "cod" ? "active" : ""
                  }`}
                  onClick={() => handlePaymentChange("cod")}
                >
                  <span className="ax-checkout-payment-radio">
                    <i />
                  </span>

                  <span className="ax-checkout-payment-icon">
                    <FaMoneyBillWave />
                  </span>

                  <span className="ax-checkout-payment-copy">
                    <strong>CASH ON DELIVERY — SAVE 25%</strong>

                    <small>Pay ₹99 now to confirm · balance on delivery</small>
                  </span>
                </button>
              </div>

              <div
                style={{
                  marginTop: "14px",
                  padding: "14px 16px",
                  border: "1px solid rgba(207,255,36,0.28)",
                  borderRadius: "10px",
                  background: "rgba(207,255,36,0.055)",
                  color: "#fff",
                  fontSize: "12px",
                  lineHeight: 1.65,
                }}
              >
                {formData.paymentMethod === "cod" ? (
                  <>
                    <strong style={{ color: "#cfff24" }}>
                      CASH ON DELIVERY · 25% OFF
                    </strong>
                    <div>
                      Pay ₹{codAdvance.toLocaleString("en-IN")} online now as
                      your order-confirmation advance.
                    </div>
                    <div>
                      Remaining ₹{codBalance.toLocaleString("en-IN")} is payable
                      when delivered.
                    </div>
                  </>
                ) : (
                  <>
                    <strong style={{ color: "#cfff24" }}>
                      FULL ONLINE PAYMENT · 40% OFF
                    </strong>
                    <div>
                      Pay ₹{total.toLocaleString("en-IN")} now and enjoy the
                      maximum discount.
                    </div>
                    <div>No amount will be due at delivery.</div>
                  </>
                )}
              </div>

              {/* DELIVERY ESTIMATE */}

              <div
                className={`ax-checkout-delivery-estimate ${
                  formData.paymentMethod === "cod" ? "is-cod" : ""
                }`}
              >
                <div className="ax-checkout-delivery-icon">
                  <FaTruck />
                </div>

                <div className="ax-checkout-delivery-content">
                  <span className="ax-checkout-delivery-kicker">
                    DELIVERY INFORMATION
                  </span>

                  <strong>Estimated delivery: 5–7 business days</strong>

                  <small>
                    Delivery timelines may vary depending on your location.
                  </small>
                </div>
              </div>

              <div className="ax-checkout-online-note">
                <FaShieldAlt />

                <span>
                  Your payment information is processed securely. Online
                  payments are completed through Razorpay.
                </span>
              </div>
            </section>

            {/* MOBILE SUBMIT BUTTON */}

            <button
              type="submit"
              form="checkout-form"
              className="ax-checkout-place-mobile"
              disabled={loading || cartItems.length === 0}
            >
              {loading
                ? "PROCESSING..."
                : formData.paymentMethod === "cod"
                  ? `PAY ₹${codAdvance.toLocaleString("en-IN")} ADVANCE`
                  : "PAY NOW & SAVE 40%"}

              <FaChevronRight />
            </button>
          </form>

          {/* RIGHT SIDE - ORDER SUMMARY */}

          <aside className="ax-checkout-summary">
            <div className="ax-checkout-summary-sticky">
              <div className="ax-checkout-summary-head">
                <span>YOUR ORDER</span>

                <FaShoppingBag />
              </div>

              {/* PRODUCTS */}

              <div className="ax-checkout-summary-items">
                {cartItems.map((item, index) => {
                  const quantity = Number(item.quantity ?? item.qty ?? 1);

                  const itemImage = getImageUrl(
                    item.image || item.customDesign?.frontImage || "",
                  );

                  return (
                    <div
                      className="ax-checkout-summary-item"
                      key={item._id || item.id || index}
                    >
                      <div className="ax-checkout-item-image">
                        {itemImage ? (
                          <img
                            src={itemImage}
                            alt={item.name || "Product"}
                            onError={(event) => {
                              console.error(
                                "CHECKOUT IMAGE FAILED:",
                                event.currentTarget.src,
                              );
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                        ) : (
                          <span>UNBOUND</span>
                        )}

                        <b>{quantity}</b>
                      </div>

                      <div className="ax-checkout-item-copy">
                        <h3>{item.name || "Product"}</h3>

                        <p>
                          {item.customDesign?.isCustom
                            ? "CUSTOM LAB"
                            : item.category || "COLLECTION"}
                          {item.size ? ` / ${item.size}` : ""}
                          {item.color ? ` / ${item.color}` : ""}
                          {item.customDesign?.colourName
                            ? ` / ${item.customDesign.colourName}`
                            : ""}
                        </p>

                        {item.customDesign?.isCustom && (
                          <p>CUSTOM ARTWORK ADDED</p>
                        )}
                      </div>

                      <strong>
                        ₹
                        {(Number(item.price || 0) * quantity).toLocaleString(
                          "en-IN",
                        )}
                      </strong>
                    </div>
                  );
                })}
              </div>

              {/* PRICE DETAILS */}

              <div className="ax-checkout-price-lines">
                <div>
                  <span>SUBTOTAL</span>

                  <strong>₹{subtotal.toLocaleString("en-IN")}</strong>
                </div>

                <div>
                  <span>SHIPPING</span>

                  {shipping === 0 ? (
                    <strong className="ax-checkout-free">FREE</strong>
                  ) : (
                    <strong>₹{shipping}</strong>
                  )}
                </div>

                <div>
                  <span>TAX (5%)</span>

                  <strong>₹{tax.toLocaleString("en-IN")}</strong>
                </div>

                <div>
                  <span>
                    {formData.paymentMethod === "cod"
                      ? "COD DISCOUNT (25%)"
                      : "PREPAID DISCOUNT (40%)"}
                  </span>
                  <strong style={{ color: "#cfff24" }}>
                    -₹{discount.toLocaleString("en-IN")}
                  </strong>
                </div>

                {formData.paymentMethod === "cod" && (
                  <>
                    <div>
                      <span>PAY NOW (COD ADVANCE)</span>
                      <strong>₹{codAdvance.toLocaleString("en-IN")}</strong>
                    </div>
                    <div>
                      <span>DUE ON DELIVERY</span>
                      <strong>₹{codBalance.toLocaleString("en-IN")}</strong>
                    </div>
                  </>
                )}

                <div className="ax-checkout-total">
                  <span>
                    {formData.paymentMethod === "cod"
                      ? "DISCOUNTED TOTAL"
                      : "PAYABLE TOTAL"}
                  </span>

                  <div>
                    <small>INR</small>

                    <strong>₹{total.toLocaleString("en-IN")}</strong>
                  </div>
                </div>
              </div>

              {/* DESKTOP SUBMIT */}

              <button
                type="submit"
                form="checkout-form"
                className="ax-checkout-place"
                disabled={loading || cartItems.length === 0}
              >
                {loading
                  ? "PROCESSING..."
                  : formData.paymentMethod === "cod"
                    ? `PAY ₹${codAdvance.toLocaleString("en-IN")} ADVANCE`
                    : "PAY NOW & SAVE 40%"}

                <FaChevronRight />
              </button>

              {/* TRUST */}

              <div className="ax-checkout-trust">
                <span>
                  <FaLock />
                  SECURE
                </span>

                <span>
                  <FaShieldAlt />
                  PROTECTED
                </span>

                <span>
                  <FaCheckCircle />
                  VERIFIED
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
