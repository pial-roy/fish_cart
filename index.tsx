/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useMemo, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from '@google/genai';

// --- TYPE DEFINITIONS ---
interface Fish {
  id: number;
  name: string;
  price: number; // Price in Rupees per kg
  imageUrl: string;
}

interface CartItem extends Fish {
  quantity: number;
}

// --- INITIAL DATA ---
const initialFishData: Omit<Fish, 'imageUrl'>[] = [
  { id: 1, name: 'Hilsha', price: 1200 },
  { id: 2, name: 'Topse', price: 600 },
  { id: 3, name: 'Golda Prawn', price: 950 },
  { id: 4, name: 'Katla', price: 450 },
  { id: 5, name: 'Bhetki', price: 700 },
  { id: 6, name: 'Rui', price: 380 },
];

// --- COMPONENTS ---

const QuantitySelector: React.FC<{ quantity: number; onQuantityChange: (newQuantity: number) => void; }> = ({ quantity, onQuantityChange }) => (
  <div className="quantity-selector">
    <button onClick={() => onQuantityChange(Math.max(1, quantity - 1))} aria-label="Decrease quantity">-</button>
    <input type="number" value={quantity} onChange={(e) => onQuantityChange(Number(e.target.value))} min="1" aria-label="Quantity"/>
    <button onClick={() => onQuantityChange(quantity + 1)} aria-label="Increase quantity">+</button>
  </div>
);

const FishCard: React.FC<{ fish: Fish; onAddToCart: (fish: Fish, quantity: number) => void; }> = ({ fish, onAddToCart }) => {
  const [quantity, setQuantity] = useState(1);

  const handleAddToCart = () => {
    onAddToCart(fish, quantity);
    setQuantity(1); // Reset quantity after adding to cart
  };

  return (
    <div className="fish-card" role="listitem">
      {fish.imageUrl ? (
         <img src={fish.imageUrl} alt={fish.name} className="fish-image" />
      ) : (
        <div className="fish-image-loader">
            <div className="spinner"></div>
        </div>
      )}
      <div className="fish-details">
        <h3 className="fish-name">{fish.name}</h3>
        <p className="fish-price">₹{fish.price} / kg</p>
        <QuantitySelector quantity={quantity} onQuantityChange={setQuantity} />
        <button className="order-button" onClick={handleAddToCart}>
          Add to Cart
        </button>
      </div>
    </div>
  );
};

const Cart: React.FC<{
  cart: CartItem[];
  isOpen: boolean;
  onClose: () => void;
  onUpdateQuantity: (fishId: number, newQuantity: number) => void;
  onRemove: (fishId: number) => void;
  onCheckout: () => void;
}> = ({ cart, isOpen, onClose, onUpdateQuantity, onRemove, onCheckout }) => {
  if (!isOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="cart-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="cart-container" onClick={(e) => e.stopPropagation()}>
        <div className="cart-header">
          <h2>Your Cart</h2>
          <button onClick={onClose} className="close-button" aria-label="Close cart">&times;</button>
        </div>
        <div className="cart-items">
          {cart.length === 0 ? (
            <p>Your cart is empty.</p>
          ) : (
            cart.map(item => (
              <div key={item.id} className="cart-item">
                <img src={item.imageUrl} alt={item.name} />
                <div className="cart-item-details">
                  <h4>{item.name}</h4>
                  <p>₹{item.price} / kg</p>
                  <QuantitySelector quantity={item.quantity} onQuantityChange={(q) => onUpdateQuantity(item.id, q)} />
                </div>
                <div className="cart-item-total">
                  <p>₹{item.price * item.quantity}</p>
                  <button onClick={() => onRemove(item.id)} className="remove-button" aria-label={`Remove ${item.name}`}>Remove</button>
                </div>
              </div>
            ))
          )}
        </div>
        {cart.length > 0 && (
          <div className="cart-summary">
            <h3>Subtotal: ₹{subtotal.toFixed(2)}</h3>
            <button className="order-button" onClick={onCheckout}>Proceed to Checkout</button>
          </div>
        )}
      </div>
    </div>
  );
};

const PaymentPage: React.FC<{ cart: CartItem[]; onBack: () => void; onPlaceOrder: () => void; }> = ({ cart, onBack, onPlaceOrder }) => {
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPlaceOrder();
  };

  return (
    <div className="payment-page">
      <button onClick={onBack} className="back-button"><i className="fas fa-arrow-left"></i> Back to Shop</button>
      <h2>Checkout</h2>
      <div className="checkout-content">
        <div className="order-summary">
          <h3>Order Summary</h3>
          {cart.map(item => (
            <div key={item.id} className="summary-item">
              <span>{item.name} (x{item.quantity})</span>
              <span>₹{(item.price * item.quantity).toFixed(2)}</span>
            </div>
          ))}
          <hr />
          <div className="summary-total">
            <strong>Total</strong>
            <strong>₹{total.toFixed(2)}</strong>
          </div>
        </div>
        <form className="customer-details" onSubmit={handleSubmit}>
          <h3>Shipping Details</h3>
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input type="text" id="name" required />
          </div>
          <div className="form-group">
            <label htmlFor="address">Address</label>
            <input type="text" id="address" required />
          </div>
          <div className="form-group">
            <label htmlFor="phone">Phone Number</label>
            <input type="tel" id="phone" required />
          </div>
          <button type="submit" className="order-button">Place Order (Cash on Delivery)</button>
        </form>
      </div>
    </div>
  );
};


const App: React.FC = () => {
  const [fishes, setFishes] = useState<Fish[]>(initialFishData.map(f => ({ ...f, imageUrl: '' })));
  const [isLoadingImages, setIsLoadingImages] = useState(true);
  const [imageGenError, setImageGenError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [view, setView] = useState<'shop' | 'payment'>('shop');
  const [searchQuery, setSearchQuery] = useState('');
  const [priceFilter, setPriceFilter] = useState('all');

  useEffect(() => {
    const generateAllImages = async () => {
      if (!process.env.API_KEY) {
        setImageGenError("API Key is missing. Cannot generate images.");
        setIsLoadingImages(false);
        return;
      }
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const updatedFishes = await Promise.all(
          initialFishData.map(async (fish) => {
            try {
                const response = await ai.models.generateImages({
                    model: 'imagen-4.0-generate-001',
                    prompt: `A photorealistic, high-quality studio photograph of a single, fresh ${fish.name} fish, displayed on a bed of crushed ice.`,
                    config: {
                      numberOfImages: 1,
                      outputMimeType: 'image/jpeg',
                    },
                });
                const base64ImageBytes = response.generatedImages[0].image.imageBytes;
                const imageUrl = `data:image/jpeg;base64,${base64ImageBytes}`;
                return { ...fish, imageUrl };
            } catch (generationError) {
                console.error(`Failed to generate image for ${fish.name}:`, generationError);
                return { ...fish, imageUrl: '' }; // Fallback to empty on error
            }
          })
        );
        setFishes(updatedFishes);
      } catch (e) {
        console.error("Error during image generation process:", e);
        setImageGenError('Could not generate fish images. Please try again later.');
      } finally {
        setIsLoadingImages(false);
      }
    };

    generateAllImages();
  }, []);

  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const filteredFishes = useMemo(() => {
    return fishes
      .filter(fish => fish.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .filter(fish => {
        if (priceFilter === 'all') return true;
        const [min, max] = priceFilter.split('-').map(Number);
        if (max) {
          return fish.price >= min && fish.price <= max;
        }
        return fish.price >= min;
      });
  }, [searchQuery, priceFilter, fishes]);

  const handleAddToCart = (fish: Fish, quantity: number) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === fish.id);
      if (existingItem) {
        return prevCart.map(item =>
          item.id === fish.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prevCart, { ...fish, quantity }];
    });
    alert(`${quantity}kg of ${fish.name} added to your cart!`);
  };

  const handleUpdateQuantity = (fishId: number, newQuantity: number) => {
    if (newQuantity < 1) {
      handleRemoveFromCart(fishId);
      return;
    }
    setCart(cart.map(item => item.id === fishId ? { ...item, quantity: newQuantity } : item));
  };
  
  const handleRemoveFromCart = (fishId: number) => {
    setCart(cart.filter(item => item.id !== fishId));
  };

  const handleCheckout = () => {
    setIsCartOpen(false);
    setView('payment');
  };
  
  const handlePlaceOrder = () => {
    alert('Thank you for your order! We will contact you shortly to confirm the delivery details.');
    setCart([]);
    setView('shop');
  };

  return (
    <>
      <header className="app-header">
        <h1>Subrata's Fresh Catch</h1>
        <p>The Finest Fish, Delivered to Your Doorstep</p>
        <button className="cart-button" onClick={() => setIsCartOpen(true)} aria-label={`Open cart, ${cartItemCount} items`}>
          <i className="fas fa-shopping-cart"></i>
          {cartItemCount > 0 && <span className="cart-count">{cartItemCount}</span>}
        </button>
      </header>

      <main>
        {view === 'shop' ? (
          <>
            <h2 className="section-title">Today's Selection</h2>
             {isLoadingImages ? (
                <div className="app-loading-container">
                    <div className="spinner"></div>
                    <p>Generating today's fresh catches...</p>
                </div>
            ) : imageGenError ? (
                <p className="error-message">{imageGenError}</p>
            ) : (
                <>
                    <div className="filter-controls">
                    <input
                        type="text"
                        placeholder="Search for fish..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="search-bar"
                        aria-label="Search for fish"
                    />
                    <select 
                        value={priceFilter} 
                        onChange={(e) => setPriceFilter(e.target.value)} 
                        className="price-filter"
                        aria-label="Filter by price"
                    >
                        <option value="all">All Prices</option>
                        <option value="0-500">Under ₹500</option>
                        <option value="500-1000">₹500 - ₹1000</option>
                        <option value="1000">Over ₹1000</option>
                    </select>
                    </div>
                    <div className="fish-list" role="list">
                    {filteredFishes.length > 0 ? (
                        filteredFishes.map((fish) => (
                        <FishCard key={fish.id} fish={fish} onAddToCart={handleAddToCart} />
                        ))
                    ) : (
                        <p>No fish match your search criteria.</p>
                    )}
                    </div>
                </>
            )}
          </>
        ) : (
          <PaymentPage cart={cart} onBack={() => setView('shop')} onPlaceOrder={handlePlaceOrder} />
        )}
      </main>

      <Cart
        cart={cart}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemove={handleRemoveFromCart}
        onCheckout={handleCheckout}
      />
      
      <footer className="app-footer">
        <p>&copy; {new Date().getFullYear()} Subrata's Fresh Catch. All Rights Reserved.</p>
      </footer>
    </>
  );
};

// --- RENDER APP ---
const container = document.getElementById('root');
if(container){
    const root = createRoot(container);
    root.render(<App />);
}