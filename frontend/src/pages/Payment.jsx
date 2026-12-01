import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  FaLock,
  FaShieldAlt,
  FaArrowLeft,
  FaCheckCircle,
  FaExclamationCircle,
  FaCreditCard,
} from "react-icons/fa";

// In production, use the current website origin when the frontend and
// backend are deployed on the same domain. For local development, use port 5000.
// If your backend is hosted on a separate domain, set VITE_API_URL to that domain.
const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? window.location.origin : "http://localhost:5000")
).replace(/\/+$/, "");

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};

const getCustomerDetails = (checkout, pending) => {
  const fullName = String(checkout?.fullName || pending?.fullName || "").trim();

  const nameParts = fullName.split(/\s+/);

  const firstName = nameParts.shift() || "";
  const lastName = nameParts.join(" ") || "Customer";

  return {
    firstName,
    lastName,
    fullName,
    email: String(checkout?.email || pending?.email || "").trim(),
    phone: String(checkout?.phoneNumber || pending?.phone || "").trim(),
  };
};

export default function Payment() {
  const navigate = useNavigate();

  const startedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const [order, setOrder] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState("");

  const [paymentCompleted, setPaymentCompleted] = useState(false);

  // =====================================================
  // GET CHECKOUT DATA
  // =====================================================

  const getPendingOrder = () => {
    try {
      const pending = localStorage.getItem("pendingOrder");
      const checkout = localStorage.getItem("checkoutData");

      if (!pending || !checkout) {
        throw new Error("Checkout information is missing.");
      }

      return {
        pending: JSON.parse(pending),
        checkout: JSON.parse(checkout),
      };
    } catch (err) {
      throw new Error(err.message || "Unable to read checkout information.");
    }
  };

  // =====================================================
  // CREATE INTERNAL ORDER
  // =====================================================

  const createInternalOrder = async (pending, checkout) => {
    const customer = getCustomerDetails(checkout, pending);

    const paymentIntent = pending.paymentIntent;

    const paymentMethod = paymentIntent === "cod_advance" ? "cod" : "razorpay";

    if (!["cod_advance", "full_payment"].includes(paymentIntent)) {
      throw new Error("Invalid payment selection.");
    }

    const items = Array.isArray(pending.items)
      ? pending.items
      : Array.isArray(pending.orderItems)
        ? pending.orderItems
        : [];

    if (!items.length) {
      throw new Error("Your cart does not contain any products.");
    }

    const payload = {
      cartId: localStorage.getItem("cartId") || "",

      customer,

      shippingAddress: {
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,

        address: pending.shippingAddress?.address || checkout.address,
        landmark: pending.shippingAddress?.landmark || checkout.landmark,
        city: pending.shippingAddress?.city || checkout.city,
        state: pending.shippingAddress?.state || checkout.state,

        pincode:
          pending.shippingAddress?.pincode ||
          pending.shippingAddress?.postalCode ||
          checkout.pincode,

        postalCode:
          pending.shippingAddress?.postalCode ||
          pending.shippingAddress?.pincode ||
          checkout.pincode,

        country: "India",
      },

      items,

      paymentMethod,
      paymentIntent,

      notes: "UNBOUND online payment",
    };

    const response = await axios.post(`${API_URL}/api/orders`, payload);

    if (!response.data?.success || !response.data?.order?._id) {
      throw new Error(response.data?.message || "Unable to create your order.");
    }

    return response.data;
  };

  // =====================================================
  // CREATE RAZORPAY ORDER
  // =====================================================

  const createRazorpayOrder = async (internalOrder, amount) => {
    const response = await axios.post(`${API_URL}/api/payments/create-order`, {
      amount,
      receipt: internalOrder.orderNumber,

      notes: {
        internalOrderId: internalOrder._id,
      },
    });

    if (!response.data?.success || !response.data?.order?.id) {
      throw new Error(
        response.data?.message || "Unable to initialize payment.",
      );
    }

    return response.data.order;
  };

  // =====================================================
  // VERIFY PAYMENT
  // =====================================================

  const verifyPayment = async (razorpayResponse, internalOrder) => {
    const response = await axios.post(`${API_URL}/api/payments/verify`, {
      razorpay_order_id: razorpayResponse.razorpay_order_id,

      razorpay_payment_id: razorpayResponse.razorpay_payment_id,

      razorpay_signature: razorpayResponse.razorpay_signature,
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Payment verification failed.");
    }

    setPaymentCompleted(true);

    localStorage.setItem(
      "completedOrder",
      JSON.stringify({
        ...internalOrder,
        paymentId: razorpayResponse.razorpay_payment_id,
        paymentStatus:
          internalOrder.paymentIntent === "cod_advance"
            ? "partially_paid"
            : "paid",
      }),
    );

    localStorage.removeItem("pendingOrder");
    localStorage.removeItem("checkoutPaymentMode");
    localStorage.removeItem("checkoutData");

    navigate("/order-success", {
      replace: true,

      state: {
        order: internalOrder,

        paymentId: razorpayResponse.razorpay_payment_id,

        paymentIntent: internalOrder.paymentIntent,
      },
    });
  };

  // =====================================================
  // OPEN RAZORPAY
  // =====================================================

  const openRazorpay = async (internalOrder, razorpayOrder, amount, key) => {
    if (!window.Razorpay) {
      throw new Error("Razorpay checkout is not available.");
    }

    return new Promise((resolve, reject) => {
      const options = {
        key,

        amount: razorpayOrder.amount,

        currency: razorpayOrder.currency || "INR",

        name: "UNBOUND",

        description:
          internalOrder.paymentIntent === "cod_advance"
            ? "COD Order Confirmation Advance"
            : "UNBOUND Prepaid Order",

        order_id: razorpayOrder.id,

        prefill: {
          name: internalOrder.customer?.fullName || "",
          email: internalOrder.customer?.email || "",
          contact: internalOrder.customer?.phone || "",
        },

        notes: {
          orderNumber: internalOrder.orderNumber,
          internalOrderId: internalOrder._id,
        },

        theme: {
          color: "#cfff24",
        },

        modal: {
          ondismiss: () => {
            reject(new Error("Payment was cancelled. You can try again."));
          },
        },

        handler: async (response) => {
          try {
            await verifyPayment(response, internalOrder);
            resolve(true);
          } catch (err) {
            reject(err);
          }
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        reject(
          new Error(
            response.error?.description || "Payment failed. Please try again.",
          ),
        );
      });

      razorpay.open();
    });
  };

  // =====================================================
  // START PAYMENT
  // =====================================================

  const startPayment = async () => {
    try {
      setLoading(true);
      setError("");

      const { pending, checkout } = getPendingOrder();

      const isCOD = pending.paymentIntent === "cod_advance";

      setPaymentMode(isCOD ? "cod" : "prepaid");

      // Load Razorpay
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded) {
        throw new Error(
          "Unable to load Razorpay. Check your internet connection.",
        );
      }

      // Get Razorpay public key
      const keyResponse = await axios.get(`${API_URL}/api/payments/key`);

      const key = keyResponse.data?.key;

      if (!key) {
        throw new Error("Razorpay Key ID is missing.");
      }

      // Create internal order
      const orderResponse = await createInternalOrder(pending, checkout);

      const internalOrder = {
        ...orderResponse.order,
        paymentIntent: pending.paymentIntent,
      };

      setOrder(internalOrder);

      // Always use backend-calculated amount
      const amount = Number(orderResponse.paymentAmount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Invalid payment amount.");
      }

      if (isCOD && Math.abs(amount - 99) > 0.001) {
        throw new Error("COD advance must be exactly ₹99.");
      }

      setPaymentAmount(amount);

      // Create Razorpay order
      const razorpayOrder = await createRazorpayOrder(internalOrder, amount);

      // Open Razorpay
      await openRazorpay(internalOrder, razorpayOrder, amount, key);
    } catch (err) {
      console.error("PAYMENT ERROR:", err);
      console.error("SERVER RESPONSE:", err.response?.data);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Something went wrong while processing payment.",
      );
    } finally {
      setLoading(false);
      setProcessing(false);
    }
  };

  // =====================================================
  // INITIALIZE
  // =====================================================

  useEffect(() => {
    if (startedRef.current) return;

    startedRef.current = true;

    startPayment();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =====================================================
  // RETRY
  // =====================================================

  const handleRetry = () => {
    startedRef.current = false;

    setError("");
    setProcessing(true);

    startPayment();
  };

  // =====================================================
  // BACK TO CHECKOUT
  // =====================================================

  const handleBack = () => {
    navigate("/checkout");
  };

  // =====================================================
  // SUCCESS UI
  // =====================================================

  if (paymentCompleted) {
    return (
      <div className="unbound-payment-page">
        <div className="unbound-payment-card">
          <FaCheckCircle className="unbound-payment-success-icon" />

          <h1>PAYMENT SUCCESSFUL</h1>

          <p>Your payment has been verified successfully.</p>
        </div>
      </div>
    );
  }

  // =====================================================
  // PAYMENT UI
  // =====================================================

  return (
    <div className="unbound-payment-page">
      <div className="unbound-payment-glow" />

      <div className="unbound-payment-container">
        <button
          className="unbound-payment-back"
          onClick={handleBack}
          type="button"
        >
          <FaArrowLeft />
          BACK TO CHECKOUT
        </button>

        <div className="unbound-payment-card">
          <div className="unbound-payment-brand">
            UNBOUND<span>.</span>
          </div>

          <div className="unbound-payment-icon">
            <FaLock />
          </div>

          <span className="unbound-payment-eyebrow">
            SECURE PAYMENT GATEWAY
          </span>

          <h1>COMPLETE YOUR PAYMENT</h1>

          <p className="unbound-payment-description">
            Your order is almost ready. Complete the secure payment to confirm
            your purchase.
          </p>

          <div className="unbound-payment-details">
            <div>
              <span>PAYMENT TYPE</span>

              <strong>
                {paymentMode === "cod" ? "COD ADVANCE" : "FULL PREPAID"}
              </strong>
            </div>

            <div>
              <span>PAYMENT AMOUNT</span>

              <strong className="unbound-payment-amount">
                ₹{paymentAmount.toLocaleString("en-IN")}
              </strong>
            </div>

            {paymentMode === "cod" && order && (
              <div>
                <span>BALANCE ON DELIVERY</span>

                <strong>
                  ₹
                  {Number(order.balanceDueOnDelivery || 0).toLocaleString(
                    "en-IN",
                  )}
                </strong>
              </div>
            )}

            {order?.orderNumber && (
              <div>
                <span>ORDER NUMBER</span>

                <strong>{order.orderNumber}</strong>
              </div>
            )}
          </div>

          {error && (
            <div className="unbound-payment-error">
              <FaExclamationCircle />

              <span>{error}</span>
            </div>
          )}

          {loading && (
            <div className="unbound-payment-loading">
              <div className="unbound-payment-spinner" />

              <p>PREPARING YOUR SECURE PAYMENT...</p>
            </div>
          )}

          {!loading && error && (
            <button
              className="unbound-payment-button"
              type="button"
              onClick={handleRetry}
              disabled={processing}
            >
              <FaCreditCard />
              TRY PAYMENT AGAIN
            </button>
          )}

          {!loading && !error && (
            <button
              className="unbound-payment-button"
              type="button"
              onClick={handleRetry}
              disabled={processing}
            >
              <FaCreditCard />
              CONTINUE TO PAYMENT
            </button>
          )}

          <div className="unbound-payment-secure">
            <FaShieldAlt />

            <span>SECURE PAYMENT POWERED BY RAZORPAY</span>
          </div>

          <div className="unbound-payment-footer">
            Your payment details are encrypted and securely processed.
          </div>
        </div>
      </div>

      <style>{`
        .unbound-payment-page {
          min-height: 100vh;
          background: #080808;
          color: #fff;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 35px 18px;
          position: relative;
          overflow: hidden;
          font-family: Arial, sans-serif;
        }

        .unbound-payment-glow {
          position: absolute;
          width: 450px;
          height: 450px;
          background: rgba(207,255,36,0.07);
          filter: blur(120px);
          border-radius: 50%;
          pointer-events: none;
        }

        .unbound-payment-container {
          width: 100%;
          max-width: 490px;
          position: relative;
          z-index: 1;
        }

        .unbound-payment-back {
          background: transparent;
          border: none;
          color: #aaa;
          display: flex;
          gap: 10px;
          align-items: center;
          cursor: pointer;
          font-size: 11px;
          letter-spacing: 1px;
          margin-bottom: 22px;
        }

        .unbound-payment-card {
          background: #111;
          border: 1px solid #292929;
          border-radius: 18px;
          padding: 38px 30px;
          text-align: center;
          box-shadow: 0 20px 80px rgba(0,0,0,0.4);
        }

        .unbound-payment-brand {
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 4px;
          margin-bottom: 35px;
        }

        .unbound-payment-brand span {
          color: #cfff24;
        }

        .unbound-payment-icon {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          background: rgba(207,255,36,0.1);
          color: #cfff24;
          display: grid;
          place-items: center;
          margin: auto auto 20px;
          font-size: 22px;
        }

        .unbound-payment-eyebrow {
          color: #cfff24;
          font-size: 10px;
          letter-spacing: 2px;
        }

        .unbound-payment-card h1 {
          font-size: 25px;
          margin: 13px 0;
          letter-spacing: 1px;
        }

        .unbound-payment-description {
          color: #999;
          font-size: 13px;
          line-height: 1.7;
          margin-bottom: 28px;
        }

        .unbound-payment-details {
          background: #191919;
          border: 1px solid #303030;
          border-radius: 12px;
          padding: 18px;
          text-align: left;
          margin-bottom: 24px;
        }

        .unbound-payment-details > div {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 11px 0;
          border-bottom: 1px solid #303030;
        }

        .unbound-payment-details > div:last-child {
          border-bottom: none;
        }

        .unbound-payment-details span {
          color: #999;
          font-size: 10px;
          letter-spacing: 1px;
        }

        .unbound-payment-details strong {
          font-size: 12px;
          text-align: right;
          overflow-wrap: anywhere;
        }

        .unbound-payment-details .unbound-payment-amount {
          color: #cfff24;
          font-size: 21px;
        }

        .unbound-payment-button {
          width: 100%;
          min-height: 54px;
          border: none;
          border-radius: 8px;
          background: #cfff24;
          color: #080808;
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 1px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          transition: 0.25s ease;
        }

        .unbound-payment-button:hover {
          background: #fff;
          transform: translateY(-2px);
        }

        .unbound-payment-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .unbound-payment-error {
          display: flex;
          gap: 10px;
          align-items: flex-start;
          text-align: left;
          background: rgba(255,50,50,0.09);
          border: 1px solid rgba(255,50,50,0.25);
          color: #ff7777;
          padding: 13px;
          border-radius: 8px;
          font-size: 12px;
          line-height: 1.6;
          margin-bottom: 20px;
        }

        .unbound-payment-loading {
          padding: 20px 0;
        }

        .unbound-payment-spinner {
          width: 35px;
          height: 35px;
          border: 3px solid #333;
          border-top-color: #cfff24;
          border-radius: 50%;
          animation: unboundSpin 0.8s linear infinite;
          margin: auto;
        }

        .unbound-payment-loading p {
          color: #aaa;
          font-size: 10px;
          letter-spacing: 1px;
          margin-top: 15px;
        }

        .unbound-payment-secure {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 9px;
          color: #cfff24;
          font-size: 10px;
          letter-spacing: 1px;
          margin-top: 25px;
        }

        .unbound-payment-footer {
          color: #666;
          font-size: 10px;
          margin-top: 18px;
          line-height: 1.6;
        }

        .unbound-payment-success-icon {
          color: #cfff24;
          font-size: 55px;
          margin-bottom: 15px;
        }

        @keyframes unboundSpin {
          to {
            transform: rotate(360deg);
          }
        }

        @media(max-width: 480px) {
          .unbound-payment-card {
            padding: 30px 20px;
          }

          .unbound-payment-card h1 {
            font-size: 21px;
          }

          .unbound-payment-details {
            padding: 13px;
          }
        }
      `}</style>
    </div>
  );
}
