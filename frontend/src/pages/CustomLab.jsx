import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ImagePlus,
  Minus,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "../styles/CustomLab.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

/*
  UNBOUND CUSTOM LAB
  Product photos are loaded from: frontend/public/Img/
  The filenames below match the names shown in your VS Code screenshot.
*/

const hoodieColours = [
  {
    id: "burgundy",
    name: "Burgundy",
    value: "#641b2a",
    front: "/Img/BURGUNDYOVERSIZEDHOODIE.png",
    back: "/Img/BURGUNDYHOODIE(BACK).png",
  },
  {
    id: "ivory",
    name: "Ivory White",
    value: "#eee9dc",
    front: "/Img/IVORYWHITEHOODIE(FRONT).png",
    back: "/Img/IVORYWHITEHOODIE(BACK).png",
  },
  {
    id: "sage",
    name: "Light Sage Green",
    value: "#a9c995",
    front: "/Img/LIGHTSAGEGREENHOODIE(FRONT).png",
    back: "/Img/LIGHTSAGEGREENHOODIE(BACK).png",
  },
  {
    id: "charcoal",
    name: "Charcoal Grey",
    value: "#45464a",
    front: "/Img/CHARCOALGREYHOODIE(FRONT).png",
    back: "/Img/CHARCOALGREYHOODIE(BACK).png",
  },
  // If you add the navy images to public/Img, uncomment and adjust these exact filenames.
  // {
  //   id: "navy",
  //   name: "Navy Blue",
  //   value: "#1c2b49",
  //   front: "/Img/NAVYBLUEHOODIE(FRONT).png",
  //   back: "/Img/NAVYBLUEHOODIE(BACK).png",
  // },
];

const sizes = ["S", "M", "L", "XL", "XXL"];
const PRICE = 1499;

function HoodiePhotoPreview({
  colour,
  side,
  artwork,
  artworkStyle,
  onArtworkPointerDown,
  customText,
  textStyle,
  onTextPointerDown,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageSrc = side === "front" ? colour.front : colour.back;
  const imageFileName = imageSrc.split("/").pop();

  React.useEffect(() => {
    setImageFailed(false);
  }, [imageSrc]);

  return (
    <div className="cl-hoodie-stage">
      <div className="cl-stage-grain" />
      <span className="cl-stage-label">UNBOUND / CUSTOM LAB</span>
      <span className="cl-stage-index">
        {side === "front" ? "01 — FRONT VIEW" : "02 — BACK VIEW"}
      </span>

      {!imageFailed ? (
        <div className="cl-product-image-wrap">
          <img
            key={imageSrc}
            className="cl-real-hoodie-image"
            src={imageSrc}
            alt={`${colour.name} hoodie ${side} view`}
            onError={() => setImageFailed(true)}
          />

          {artwork && (
            <div
              className="cl-artwork-positioner"
              style={{
                left: `${artworkStyle.x}%`,
                top: `${artworkStyle.y}%`,
                width: `${artworkStyle.scale}%`,
              }}
              onPointerDown={onArtworkPointerDown}
              title="Drag your artwork to reposition it"
            >
              <img
                src={artwork}
                alt="Uploaded artwork preview"
                draggable="false"
              />
            </div>
          )}
          {customText.trim() && (
            <div
              className="cl-custom-text-positioner"
              style={{
                left: `${textStyle.x}%`,
                top: `${textStyle.y}%`,
                color: textStyle.color,
                fontFamily: textStyle.fontFamily,
                fontSize: `${textStyle.fontSize}px`,
                fontWeight: textStyle.fontWeight,
                letterSpacing: `${textStyle.letterSpacing}px`,
              }}
              onPointerDown={onTextPointerDown}
              title="Drag your text to reposition it"
            >
              {customText}
            </div>
          )}
        </div>
      ) : (
        <div className="cl-image-missing">
          <strong>PRODUCT IMAGE NOT FOUND</strong>
          <span>
            Check that this exact file exists inside <b>frontend/public/Img/</b>
            :
          </span>
          <code>{imageFileName}</code>
          <small>
            Check capital letters, spaces and brackets in the filename.
          </small>
        </div>
      )}

      <div className="cl-stage-bottom">
        <span>
          {colour.name.toUpperCase()} / {side.toUpperCase()}
        </span>
        <span>UNBOUND®</span>
      </div>
    </div>
  );
}

export default function CustomLab() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const stageRef = useRef(null);

  const [colour, setColour] = useState(hoodieColours[0]);
  const [size, setSize] = useState("L");
  const [side, setSide] = useState("front");
  const [artwork, setArtwork] = useState("");
  const [artworkName, setArtworkName] = useState("");
  const [artworkStyle, setArtworkStyle] = useState({ x: 50, y: 49, scale: 22 });
  const [customText, setCustomText] = useState("");
  const [textStyle, setTextStyle] = useState({
    x: 50,
    y: 68,
    fontSize: 24,
    color: "#ffffff",
    fontFamily: "Arial, sans-serif",
    fontWeight: 700,
    letterSpacing: 1,
  });
  const [notice, setNotice] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [isSaving, setIsSaving] = useState(false);

  const total = useMemo(() => PRICE * quantity, [quantity]);

  const uploadArtwork = (file) => {
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setNotice("Please upload a PNG, JPG or WEBP image.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setNotice("Your image must be smaller than 10MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setArtwork(String(reader.result));
      setArtworkName(file.name);
      setArtworkStyle({ x: 50, y: 49, scale: 22 });
      setNotice(
        "Your artwork is ready. Drag it over the hoodie to position it.",
      );
    };
    reader.onerror = () =>
      setNotice("Could not read this image. Please try another file.");
    reader.readAsDataURL(file);
  };

  const handleArtworkPointerDown = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const initial = { ...artworkStyle };
    const stage = event.currentTarget.parentElement;
    const rect = stage.getBoundingClientRect();

    const move = (moveEvent) => {
      const deltaX = ((moveEvent.clientX - startX) / rect.width) * 100;
      const deltaY = ((moveEvent.clientY - startY) / rect.height) * 100;
      setArtworkStyle((current) => ({
        ...current,
        x: Math.max(15, Math.min(85, initial.x + deltaX)),
        y: Math.max(12, Math.min(88, initial.y + deltaY)),
      }));
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const handleTextPointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const initial = { ...textStyle };
    const stage = event.currentTarget.parentElement;
    const rect = stage.getBoundingClientRect();

    const move = (moveEvent) => {
      const deltaX = ((moveEvent.clientX - startX) / rect.width) * 100;
      const deltaY = ((moveEvent.clientY - startY) / rect.height) * 100;
      setTextStyle((current) => ({
        ...current,
        x: Math.max(15, Math.min(85, initial.x + deltaX)),
        y: Math.max(12, Math.min(88, initial.y + deltaY)),
      }));
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const removeCustomText = () => {
    setCustomText("");
    setNotice("Custom text removed.");
  };

  const removeArtwork = () => {
    setArtwork("");
    setArtworkName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setNotice("Artwork removed.");
  };

  const handleSaveDesign = async () => {
    if (isSaving) return;

    if (!artwork && !customText.trim()) {
      setNotice("Upload artwork or enter custom text before adding to cart.");
      return;
    }

    try {
      setIsSaving(true);
      setNotice(
        artwork ? "Uploading your artwork..." : "Saving your custom text...",
      );

      // Keep the same cart ID used by the existing Cart page.
      let cartId = localStorage.getItem("axiee-cart-id");

      if (!cartId) {
        cartId = `cart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem("axiee-cart-id", cartId);
      }

      let uploadedArtworkUrl = "";
      let uploadedArtworkName = "";

      // Upload artwork only when the customer selected an image.
      if (artwork) {
        const artworkResponse = await fetch(artwork);
        const artworkBlob = await artworkResponse.blob();
        const mimeType = artworkBlob.type || "image/png";
        const extension =
          mimeType === "image/jpeg"
            ? ".jpg"
            : mimeType === "image/webp"
              ? ".webp"
              : ".png";
        const safeArtworkName = artworkName || `unbound-artwork${extension}`;
        const artworkFile = new File([artworkBlob], safeArtworkName, {
          type: mimeType,
        });
        const formData = new FormData();
        formData.append("artwork", artworkFile);

        const uploadResponse = await fetch(
          `${API_URL}/api/cart/upload-design`,
          {
            method: "POST",
            body: formData,
          },
        );
        const uploadData = await uploadResponse.json().catch(() => ({}));
        if (
          !uploadResponse.ok ||
          !uploadData.success ||
          !uploadData.artworkUrl
        ) {
          throw new Error(uploadData.message || "Artwork upload failed.");
        }
        uploadedArtworkUrl = uploadData.artworkUrl;
        uploadedArtworkName = uploadData.artworkName || safeArtworkName;
      }

      // Save the permanent image URL and editable text settings with the cart item.
      const customDesign = {
        isCustom: true,
        colourId: colour.id,
        colourName: colour.name,
        colourHex: colour.value,
        frontImage: colour.front,
        backImage: colour.back,
        artworkUrl: uploadedArtworkUrl,
        artworkName: uploadedArtworkName,
        artworkPosition: {
          x: Number(artworkStyle.x),
          y: Number(artworkStyle.y),
          scale: Number(artworkStyle.scale),
        },
        previewSide: side,
        customText: {
          value: customText.trim(),
          x: Number(textStyle.x),
          y: Number(textStyle.y),
          fontSize: Number(textStyle.fontSize),
          color: textStyle.color,
          fontFamily: textStyle.fontFamily,
          fontWeight: Number(textStyle.fontWeight),
          letterSpacing: Number(textStyle.letterSpacing),
        },
      };

      setNotice("Saving your custom hoodie to cart...");

      const cartResponse = await fetch(`${API_URL}/api/cart/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          cartId,
          name: "Custom Designed Hoodie",
          category: "UNBOUND CUSTOM LAB",
          price: PRICE,
          image: colour.front,
          size,
          color: colour.name,
          quantity,
          customDesign,
        }),
      });

      const cartData = await cartResponse.json().catch(() => ({}));

      if (!cartResponse.ok || !cartData.success) {
        throw new Error(
          cartData.message ||
            cartData.error ||
            "Could not add the hoodie to your cart.",
        );
      }

      // Keep the shared cart badge and Cart page in sync.
      window.dispatchEvent(
        new CustomEvent("axiee-cart-updated", {
          detail: cartData.cart,
        }),
      );

      setNotice("Your custom hoodie has been added to your cart!");

      window.setTimeout(() => {
        navigate("/cart");
      }, 700);
    } catch (error) {
      console.error("❌ CUSTOM LAB SAVE ERROR:", error);
      setNotice(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="custom-lab-page">
      <section className="cl-intro">
        <div className="cl-breadcrumb">
          <button type="button" onClick={() => navigate("/")}>
            HOME
          </button>
          <span>/</span>
          <span>CUSTOM LAB</span>
        </div>

        <div className="cl-intro-row">
          <div>
            <p className="cl-eyebrow">UNBOUND / PERSONALISE YOUR PIECE</p>
            <h1>
              MAKE IT <span>YOURS.</span>
            </h1>
          </div>
          <p className="cl-intro-copy">
            Your hoodie. Your artwork.
            <br />
            Your rules.
          </p>
        </div>

        <div className="cl-progress">
          <span className="is-current">
            <b>01</b> CHOOSE YOUR HOODIE
          </span>
          <i />
          <span>
            <b>02</b> ADD YOUR ARTWORK
          </span>
          <i />
          <span>
            <b>03</b> PREVIEW &amp; ORDER
          </span>
        </div>
      </section>

      <section className="cl-workspace">
        <div className="cl-preview-column">
          <div className="cl-preview-heading">
            <div>
              <span>LIVE PRODUCT PREVIEW</span>
              <small>Real hoodie photos · updates instantly</small>
            </div>
            <span className="cl-live-dot">● LIVE</span>
          </div>

          <div className="cl-preview-frame" ref={stageRef}>
            <HoodiePhotoPreview
              colour={colour}
              side={side}
              artwork={artwork}
              artworkStyle={artworkStyle}
              onArtworkPointerDown={handleArtworkPointerDown}
              customText={customText}
              textStyle={textStyle}
              onTextPointerDown={handleTextPointerDown}
            />
          </div>

          <div className="cl-preview-controls">
            <div className="cl-side-toggle">
              <button
                type="button"
                className={side === "front" ? "selected" : ""}
                onClick={() => setSide("front")}
              >
                FRONT
              </button>
              <button
                type="button"
                className={side === "back" ? "selected" : ""}
                onClick={() => setSide("back")}
              >
                BACK
              </button>
            </div>
            <span className="cl-drag-hint">
              {artwork || customText
                ? "DRAG IMAGE OR TEXT TO POSITION"
                : "UPLOAD ARTWORK OR ADD TEXT"}
            </span>
            <button
              type="button"
              className="cl-reset"
              onClick={() => {
                setArtworkStyle({ x: 50, y: 49, scale: 22 });
                setTextStyle((current) => ({ ...current, x: 50, y: 68 }));
              }}
            >
              <RotateCw size={14} /> RESET
            </button>
          </div>

          <div className="cl-benefits">
            <div>
              <span>↗</span>
              <p>
                DELIVERY
                <br />
                <b>1–2 DAYS</b>
              </p>
            </div>
            <div>
              <span>↻</span>
              <p>
                <b>30 DAYS</b>
                <br />
                EXCHANGE
              </p>
            </div>
            <div>
              <span>◇</span>
              <p>
                PREMIUM
                <br />
                <b>QUALITY</b>
              </p>
            </div>
            <div>
              <span>✳</span>
              <p>
                CUSTOM
                <br />
                <b>DESIGNED</b>
              </p>
            </div>
          </div>
        </div>

        <aside className="cl-options-column">
          <section className="cl-option-section">
            <div className="cl-section-title">
              <span>01</span>
              <div>
                <h2>CHOOSE YOUR STYLE</h2>
                <p>Your everyday oversized essential.</p>
              </div>
            </div>

            <div className="cl-base-card">
              <div className="cl-mini-hoodie">▱</div>
              <div>
                <strong>OVERSIZED PULLOVER</strong>
                <small>Heavyweight / Relaxed fit</small>
              </div>
              <Check size={18} />
            </div>

            <div className="cl-field-label">
              <span>CHOOSE COLOUR</span>
              <strong>{colour.name}</strong>
            </div>

            <div className="cl-swatches">
              {hoodieColours.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`cl-swatch ${colour.id === item.id ? "active" : ""}`}
                  style={{ "--swatch": item.value }}
                  onClick={() => setColour(item)}
                  aria-label={`Choose ${item.name}`}
                  title={item.name}
                />
              ))}
            </div>

            <div className="cl-colour-name-list">
              {hoodieColours.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={colour.id === item.id ? "active" : ""}
                  onClick={() => setColour(item)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="cl-field-label">
              <span>SELECT SIZE</span>
              <small>Choose your usual oversized fit</small>
            </div>
            <div className="cl-sizes">
              {sizes.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={size === item ? "selected" : ""}
                  onClick={() => setSize(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="cl-option-section cl-art-section">
            <div className="cl-section-title">
              <span>02</span>
              <div>
                <h2>ADD YOUR DESIGN</h2>
                <p>Upload your artwork and make it yours.</p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(event) => uploadArtwork(event.target.files?.[0])}
            />

            {!artwork ? (
              <button
                type="button"
                className="cl-upload-box"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="cl-upload-icon">
                  <Upload size={24} />
                </span>
                <strong>DROP YOUR DESIGN HERE</strong>
                <span>or click to browse your files</span>
                <small>PNG, JPG, WEBP · MAX 10MB</small>
                <em>
                  <ImagePlus size={16} /> UPLOAD IMAGE
                </em>
              </button>
            ) : (
              <div className="cl-uploaded-file">
                <img src={artwork} alt="Artwork thumbnail" />
                <div>
                  <strong>{artworkName}</strong>
                  <small>Ready to position on your hoodie</small>
                </div>
                <button
                  type="button"
                  onClick={removeArtwork}
                  aria-label="Remove artwork"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            )}

            {artwork && (
              <div className="cl-art-controls">
                <div className="cl-field-label">
                  <span>ARTWORK SIZE</span>
                  <strong>{artworkStyle.scale}%</strong>
                </div>
                <div className="cl-range-row">
                  <Minus size={14} />
                  <input
                    type="range"
                    min="8"
                    max="42"
                    value={artworkStyle.scale}
                    onChange={(event) =>
                      setArtworkStyle((current) => ({
                        ...current,
                        scale: Number(event.target.value),
                      }))
                    }
                  />
                  <Plus size={14} />
                </div>
              </div>
            )}

            <div className="cl-text-editor">
              <div className="cl-field-label">
                <span>ADD CUSTOM TEXT</span>
                <small>{customText.length}/40</small>
              </div>
              <input
                className="cl-text-input"
                type="text"
                maxLength={40}
                value={customText}
                onChange={(event) => setCustomText(event.target.value)}
                placeholder="Type a name, quote or initials..."
                aria-label="Custom hoodie text"
              />

              <div className="cl-field-label">
                <span>FONT STYLE</span>
              </div>
              <div className="cl-font-options">
                {[
                  {
                    label: "CLASSIC",
                    family: "Georgia, serif",
                    weight: 500,
                    spacing: 0,
                  },
                  {
                    label: "BOLD",
                    family: "Arial, sans-serif",
                    weight: 800,
                    spacing: 1,
                  },
                  {
                    label: "MINIMAL",
                    family: "'DM Sans', sans-serif",
                    weight: 400,
                    spacing: 2,
                  },
                  {
                    label: "EDITORIAL",
                    family: "'Playfair Display', Georgia, serif",
                    weight: 600,
                    spacing: 0,
                  },
                ].map((font) => (
                  <button
                    type="button"
                    key={font.label}
                    className={
                      textStyle.fontFamily === font.family ? "active" : ""
                    }
                    onClick={() =>
                      setTextStyle((current) => ({
                        ...current,
                        fontFamily: font.family,
                        fontWeight: font.weight,
                        letterSpacing: font.spacing,
                      }))
                    }
                  >
                    {font.label}
                  </button>
                ))}
              </div>

              <div className="cl-field-label">
                <span>TEXT COLOUR</span>
                <strong>{textStyle.color.toUpperCase()}</strong>
              </div>
              <div className="cl-text-colours">
                {[
                  "#ffffff",
                  "#111111",
                  "#c8ff00",
                  "#c0c0c0",
                  "#d6ad65",
                  "#641b2a",
                ].map((hex) => (
                  <button
                    type="button"
                    key={hex}
                    aria-label={`Text colour ${hex}`}
                    title={hex}
                    className={textStyle.color === hex ? "active" : ""}
                    style={{ "--text-swatch": hex }}
                    onClick={() =>
                      setTextStyle((current) => ({ ...current, color: hex }))
                    }
                  />
                ))}
              </div>

              <div className="cl-field-label">
                <span>TEXT SIZE</span>
                <strong>{textStyle.fontSize}px</strong>
              </div>
              <div className="cl-range-row">
                <Minus size={14} />
                <input
                  type="range"
                  min="12"
                  max="48"
                  value={textStyle.fontSize}
                  onChange={(event) =>
                    setTextStyle((current) => ({
                      ...current,
                      fontSize: Number(event.target.value),
                    }))
                  }
                />
                <Plus size={14} />
              </div>
              {customText && (
                <button
                  type="button"
                  className="cl-remove-text"
                  onClick={removeCustomText}
                >
                  <Trash2 size={14} /> REMOVE CUSTOM TEXT
                </button>
              )}
              <p className="cl-upload-note">
                Drag your text directly on the hoodie preview to position it.
                You can use text and an uploaded image together.
              </p>
            </div>

            <p className="cl-upload-note">
              Transparent PNG artwork gives the cleanest image preview. You can
              combine it with your custom text.
            </p>
          </section>

          <section className="cl-option-section cl-order-section">
            <div className="cl-section-title">
              <span>03</span>
              <div>
                <h2>YOUR CUSTOM PIECE</h2>
                <p>Review your selection before continuing.</p>
              </div>
            </div>

            <div className="cl-order-row">
              <span>Custom oversized hoodie</span>
              <strong>₹{PRICE.toLocaleString("en-IN")}</strong>
            </div>
            <div className="cl-order-row">
              <span>Quantity</span>
              <div className="cl-quantity">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus size={13} />
                </button>
                <b>{quantity}</b>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>
            <div className="cl-total-row">
              <span>ESTIMATED TOTAL</span>
              <strong>₹{total.toLocaleString("en-IN")}</strong>
            </div>

            <button
              type="button"
              className="cl-add-button"
              onClick={handleSaveDesign}
              disabled={isSaving}
            >
              {isSaving ? "SAVING YOUR DESIGN..." : "ADD TO CART"}
              {!isSaving && <ArrowRight size={18} />}
            </button>
            <p className="cl-order-footnote">
              Your custom design will be saved to your cart.
            </p>
          </section>
        </aside>
      </section>

      {notice && (
        <div className="cl-toast" role="status">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </main>
  );
}
