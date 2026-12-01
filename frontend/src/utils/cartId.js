const getCartId = () => {
  let cartId = localStorage.getItem("axiee-cart-id");

  if (!cartId) {
    cartId = `cart-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 10)}`;

    localStorage.setItem("axiee-cart-id", cartId);
  }

  return cartId;
};

export default getCartId;
