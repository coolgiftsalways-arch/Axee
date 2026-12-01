import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "../controllers/cartController.js";

const router = express.Router();

/* =========================================================
   CUSTOM ARTWORK STORAGE
========================================================= */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const productImagesPath =
  process.env.PRODUCT_IMAGES_PATH ||
  path.resolve(__dirname, "../product-images");

const customDesignsPath = path.join(productImagesPath, "custom-designs");

fs.mkdirSync(customDesignsPath, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, customDesignsPath);
  },

  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const safeName = file.originalname
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 50);

    cb(null, `custom-${Date.now()}-${safeName}${extension}`);
  },
});

const upload = multer({
  storage,

  limits: {
    fileSize: 10 * 1024 * 1024,
  },

  fileFilter: (_req, file, cb) => {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only PNG, JPG and WEBP images are allowed."));
    }

    cb(null, true);
  },
});

/* =========================================================
   UPLOAD CUSTOM ARTWORK

   POST /api/cart/upload-design
========================================================= */

router.post("/upload-design", upload.single("artwork"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an artwork image.",
      });
    }

    const artworkUrl = `/product-images/custom-designs/${req.file.filename}`;

    return res.status(201).json({
      success: true,
      message: "Artwork uploaded successfully.",
      artworkUrl,
      artworkName: req.file.originalname,
    });
  } catch (error) {
    console.error("Artwork upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Artwork upload failed.",
    });
  }
});

/* =========================================================
   ADD TO CART
========================================================= */

router.post("/add", addToCart);

/* =========================================================
   GET CART
========================================================= */

router.get("/:cartId", getCart);

/* =========================================================
   UPDATE CART ITEM
========================================================= */

router.patch("/:cartId/item/:itemId", updateCartItem);

/* =========================================================
   REMOVE CART ITEM
========================================================= */

router.delete("/:cartId/item/:itemId", removeCartItem);

/* =========================================================
   CLEAR CART
========================================================= */

router.delete("/:cartId/clear", clearCart);

export default router;
