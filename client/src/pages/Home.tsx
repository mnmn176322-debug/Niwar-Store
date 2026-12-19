import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  Check,
  ChevronDown,
  Heart,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import { DEFAULT_STORE_CONFIG, type PublicStoreConfig } from "@/config/storeConfig";

type Product = {
  id: number;
  name: string;
  category: string;
  categoryLabel: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  badge?: string;
  description: string;
  image: string;
  accent: string;
};

type CartItem = Product & { quantity: number };

const categories = ["الكل", "أزياء", "تقنية", "إكسسوارات", "عناية"];

// يبدأ المتجر فارغاً؛ المنتجات الوحيدة التي تظهر هي التي يضيفها صاحب المتجر من /admin.
const products: Product[] = [];
const formatPrice = (value: number) => `${value.toLocaleString("ar-SA")} ر.س`;

function Logo({ src }: { src?: string }) {
  return (
    <a href="#top" className="brand" aria-label="نوير ستور - الرئيسية">
      <span className="brand-mark">{src ? <img src={src} alt="" /> : <span>ن</span>}</span>
      <span className="brand-copy">
        <strong>نوير</strong>
        <small>STORE / 24</small>
      </span>
    </a>
  );
}

function ProductCard({ product, onQuickView, onAdd }: { product: Product; onQuickView: (product: Product) => void; onAdd: (product: Product) => void }) {
  return (
    <article className="product-card" style={{ "--card-accent": product.accent } as React.CSSProperties}>
      <div className="product-media" onClick={() => onQuickView(product)} role="button" tabIndex={0} onKeyDown={(event) => event.key === "Enter" && onQuickView(product)}>
        <img src={product.image} alt={product.name} loading="lazy" />
        <div className="media-shade" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button className="heart-button" aria-label={`إضافة ${product.name} للمفضلة`} onClick={(event) => event.stopPropagation()}><Heart size={17} /></button>
        <button className="quick-view" onClick={(event) => { event.stopPropagation(); onQuickView(product); }}>عرض سريع <ArrowUpLeft size={15} /></button>
      </div>
      <div className="product-info">
        <div className="product-meta"><span>{product.categoryLabel}</span><span className="rating"><Star size={13} fill="currentColor" /> {product.rating}</span></div>
        <h3>{product.name}</h3>
        <div className="product-bottom">
          <div className="price-block"><strong>{formatPrice(product.price)}</strong>{product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}</div>
          <button className="add-button" aria-label={`إضافة ${product.name} للسلة`} onClick={() => onAdd(product)}><Plus size={18} /></button>
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const [activeCategory, setActiveCategory] = useState("الكل");
  const [search, setSearch] = useState("");
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [storeConfig, setStoreConfig] = useState<PublicStoreConfig>(DEFAULT_STORE_CONFIG);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch("/api/store/data")
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("store unavailable")))
      .then((data: { settings: PublicStoreConfig; products: Product[] }) => {
        setStoreConfig(data.settings);
        setAdminProducts(data.products);
      })
      .catch(() => {
        // Keep the empty catalog and default brand settings if the API is temporarily unavailable.
      });
  }, []);

  const coupon = storeConfig.coupon;

  const allProducts = useMemo(() => [...adminProducts, ...products], [adminProducts]);
  const filteredProducts = useMemo(() => allProducts.filter((product) => {
    const matchesCategory = activeCategory === "الكل" || product.categoryLabel === activeCategory;
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [activeCategory, search, allProducts]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  };

  const addToCart = (product: Product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    showToast(`تمت إضافة ${product.name} للسلة`);
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart((current) => current.flatMap((item) => item.id === id ? (item.quantity + delta > 0 ? [{ ...item, quantity: item.quantity + delta }] : []) : [item]));
  };

  return (
    <div className="noir-app" dir="rtl" id="top" style={{ "--noir-blue": storeConfig.primaryColor, "--noir-cyan": storeConfig.secondaryColor, "--noir-gradient": `linear-gradient(135deg, ${storeConfig.primaryColor}, ${storeConfig.secondaryColor})` } as React.CSSProperties}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="top-strip"><span>شحن مجاني للطلبات فوق ٣٠٠ ر.س</span><span className="strip-dot">●</span><span>توصيل سريع داخل المملكة</span><span className="strip-code">كود الخصم: <b>{coupon?.code || "NOIR10"}</b>{coupon ? ` — ${coupon.discount}%` : ""}</span></div>

      <header className="site-header">
        <div className="header-inner">
          <Logo src={storeConfig.storeLogo} />
          <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
            <a href="#shop" onClick={() => setMenuOpen(false)}>المتجر <span className="nav-new">جديد</span></a>
            <a href="#offers" onClick={() => setMenuOpen(false)}>العروض</a>
            <a href="#story" onClick={() => setMenuOpen(false)}>عن نوير</a>
            <a href={storeConfig.contactUrl} target="_blank" rel="noreferrer" onClick={() => setMenuOpen(false)}>تواصل مع الإدارة</a>
          </nav>
          <div className="header-actions">
            <label className="search-box">
              <Search size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث عن شيء مختلف..." aria-label="البحث في المنتجات" />
            </label>
            <button className="icon-action cart-trigger" onClick={() => setCartOpen(true)} aria-label="فتح السلة"><ShoppingBag size={20} /><span>{cartCount}</span></button>
            <button className="menu-trigger" onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة"><span /><span /></button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero-section hero-section--text-only" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> DROP 07 / 2024</div>
            <h1 id="hero-title">خلك <em>مختلف.</em><br />خلك <span>نوير.</span></h1>
            <p>أشياء تشبهك. اختيارات جريئة، تفاصيل محسوبة، وحضور ما يحتاج تعريف.</p>
            <div className="hero-actions"><a className="primary-cta" href="#shop">اكتشف المجموعة <ArrowLeft size={17} /></a><a className="text-link" href="#story">ليش نوير؟ <ArrowUpLeft size={15} /></a></div>
            <div className="hero-proof"><div className="avatar-stack"><span>م</span><span>ر</span><span>س</span></div><div><strong>+٤,٨٠٠</strong><small>شخص اختاروا نوير هذا الشهر</small></div></div>
          </div>
        </section>

        <section className="ticker" aria-label="رسالة نوير"><div className="ticker-track"><span>NOIR IS A MOOD</span><i>✦</i><span>اختيارات جريئة</span><i>✦</i><span>NOIR IS A MOOD</span><i>✦</i><span>اختيارات جريئة</span><i>✦</i><span>NOIR IS A MOOD</span></div></section>

        <section className="shop-section" id="shop">
          <div className="section-heading"><div><span className="section-kicker">02 / اختياراتنا الآن</span><h2>الأكثر لفتاً للنظر</h2></div><a className="outline-link" href="#shop">شوف الكل <ArrowLeft size={16} /></a></div>
          <div className="filter-row"><div className="filter-tabs">{categories.map((category) => <button key={category} className={activeCategory === category ? "active" : ""} onClick={() => setActiveCategory(category)}>{category}</button>)}</div><span className="result-count">{filteredProducts.length} منتجات</span></div>
          {filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product) => <ProductCard key={product.id} product={product} onQuickView={setSelectedProduct} onAdd={addToCart} />)}</div> : <div className="empty-state"><Search size={27} /><h3>ما لقينا هذا الشيء للحين</h3><p>جرّب كلمة ثانية أو اختر فئة مختلفة.</p></div>}
        </section>

        <section className="offer-section" id="offers">
          <div className="offer-inner"><div className="offer-copy"><span className="section-kicker">03 / عرض محدود</span><h2>لا تنتظر<br /><em>الموجة.</em></h2><p>خصم {coupon?.discount || 10}٪ على أول طلب لك. لأن القطع الحلوة ما تجي كل يوم.</p><div className="offer-code"><span>{coupon?.code || "NOIR10"}</span><button onClick={() => { const code = coupon?.code || "NOIR10"; navigator.clipboard?.writeText(code); showToast("تم نسخ الكود"); }}>انسخ الكود <ArrowUpLeft size={14} /></button></div></div><div className="offer-art"><div className="offer-ring ring-large" /><div className="offer-ring ring-small" /><span>{coupon?.discount || 10}<sup>%</sup></span><small>OFF / FIRST ORDER</small></div></div>
        </section>

        <section className="story-section" id="story"><div className="story-number">04</div><div className="story-content"><span className="section-kicker">/ عن نوير</span><h2>مو متجر.<br /><span>هذه طريقة تفكير.</span></h2><p>نوير ستور مساحة للأشياء التي تملك حضوراً. نختار قطعنا بعناية، نحب التفاصيل، ونؤمن أن الأسلوب الحقيقي يبدأ من قرار صغير: أن تختار ما يشبهك.</p><a className="text-link" href="#shop">تعرّف على عالم نوير <ArrowLeft size={16} /></a></div><div className="story-stamp"><Sparkles size={20} /><span>CURATED<br />WITH INTENT</span></div></section>
      </main>

      <footer className="site-footer"><div className="footer-main"><Logo src={storeConfig.storeLogo} /><p>اختيارات جريئة<br />لأيام ما تشبه بعضها.</p><div className="footer-links"><div><span>استكشف</span><a href="#shop">المتجر</a><a href="#offers">العروض</a><a href="#story">عن نوير</a></div><div><span>تحتاج مساعدة؟</span><a href="#top">تواصل معنا</a><a href="#top">الشحن والاستبدال</a><a href="#top">الأسئلة الشائعة</a></div></div><div className="newsletter"><span>خلّك على الموجة</span><p>أول من يعرف عن الدروب الجديد.</p><div className="newsletter-input"><input placeholder="بريدك الإلكتروني" type="email" /><button aria-label="الاشتراك"><ArrowLeft size={16} /></button></div></div><a className="admin-footer-link" href="/admin">لوحة التحكم <ArrowUpLeft size={13} /></a></div><div className="footer-bottom"><span>© 2024 NOIR STORE. ALL RIGHTS RESERVED.</span><span>صنع بشغف في الرياض <span className="blue-dot">●</span></span></div></footer>

      {toast && <div className="toast"><Check size={17} /> {toast}</div>}

      {selectedProduct && <div className="modal-backdrop" onClick={() => setSelectedProduct(null)}><div className="product-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedProduct(null)} aria-label="إغلاق"><X size={19} /></button><div className="modal-image"><img src={selectedProduct.image} alt={selectedProduct.name} /><span>{selectedProduct.categoryLabel}</span></div><div className="modal-details"><div className="product-meta"><span>{selectedProduct.badge || "مختار لك"}</span><span className="rating"><Star size={13} fill="currentColor" /> {selectedProduct.rating} ({selectedProduct.reviews})</span></div><h2>{selectedProduct.name}</h2><p>{selectedProduct.description}</p><strong className="modal-price">{formatPrice(selectedProduct.price)}</strong><button className="primary-cta modal-cta" onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); setCartOpen(true); }}>أضف للسلة <ShoppingBag size={17} /></button><div className="modal-note"><Truck size={16} /> شحن مجاني للطلبات فوق ٣٠٠ ر.س</div></div></div></div>}

      {cartOpen && <div className="drawer-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-drawer" onClick={(event) => event.stopPropagation()}><div className="drawer-head"><div><span className="section-kicker">سلتك</span><h2>جاهز للخطوة التالية؟</h2></div><button className="modal-close" onClick={() => setCartOpen(false)} aria-label="إغلاق السلة"><X size={19} /></button></div>{cart.length ? <><div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.id}><img src={item.image} alt="" /><div className="cart-item-info"><strong>{item.name}</strong><span>{formatPrice(item.price)}</span><div className="quantity"><button onClick={() => updateQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button onClick={() => updateQuantity(item.id, 1)}><Plus size={13} /></button></div></div><button className="remove-item" onClick={() => updateQuantity(item.id, -item.quantity)}><X size={14} /></button></div>)}</div><div className="cart-summary"><div><span>المجموع</span><strong>{formatPrice(cartTotal)}</strong></div><small>الشحن والضريبة تحسب عند الدفع</small><button className="primary-cta checkout-button" onClick={() => showToast("الدفع سيكون متاحاً قريباً")}>إتمام الطلب <ArrowLeft size={17} /></button></div></> : <div className="empty-cart"><ShoppingBag size={32} /><h3>السلة فاضية حالياً</h3><p>أضف قطعة أو قطعتين وخلك على ذوقك.</p><button className="outline-link" onClick={() => setCartOpen(false)}>ابدأ التسوق <ArrowLeft size={16} /></button></div>}</aside></div>}
    </div>
  );
}
