import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, LogOut, PackagePlus, Palette, Percent, Pencil, ShieldCheck, Trash2, X } from "lucide-react";
import { DEFAULT_CONTACT_URL, DEFAULT_STORE_CONFIG, type PublicStoreConfig } from "@/config/storeConfig";

type AdminProduct = {
  id: number;
  name: string;
  category: string;
  categoryLabel: string;
  price: number;
  oldPrice?: number | null;
  rating: number;
  reviews: number;
  badge?: string | null;
  description: string;
  image: string;
  accent: string;
};

type ProductDraft = Omit<AdminProduct, "id" | "rating" | "reviews">;
type AdminData = { settings: PublicStoreConfig & { couponDays: number }; products: AdminProduct[] };

const categories = ["أزياء", "تقنية", "إكسسوارات", "عناية"];
const defaultProduct: ProductDraft = {
  name: "",
  category: "أزياء",
  categoryLabel: "أزياء",
  price: 0,
  oldPrice: null,
  badge: "من الإدارة",
  description: "",
  image: "https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?auto=format&fit=crop&w=900&q=88",
  accent: "#1388ff",
};

async function api<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(path, { credentials: "include", ...options, headers: { "Content-Type": "application/json", "X-Noir-Admin": "1", ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error || "حدث خطأ غير متوقع");
  return body as T;
}

export default function Admin() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [settings, setSettings] = useState<AdminData["settings"]>({ ...DEFAULT_STORE_CONFIG, couponDays: 30 });
  const [productForm, setProductForm] = useState<ProductDraft>(defaultProduct);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    const data = await api<AdminData>("/api/admin/data");
    setProducts(data.products);
    setSettings(data.settings);
  };

  useEffect(() => {
    api<{ authenticated: boolean }>("/api/admin/session", { headers: {} })
      .then(() => { setAuthenticated(true); return loadData(); })
      .catch(() => setAuthenticated(false));
  }, []);

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setLoginError("");
    try {
      await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password }), headers: {} });
      setAuthenticated(true);
      setPassword("");
      await loadData();
    } catch (loginFailure) {
      setLoginError(loginFailure instanceof Error && loginFailure.message === "TOO_MANY_ATTEMPTS" ? "تم إيقاف المحاولات مؤقتاً. حاول بعد 15 دقيقة." : "كلمة المرور غير صحيحة");
    }
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const path = editingId ? `/api/admin/products/${editingId}` : "/api/admin/products";
      await api(path, { method: editingId ? "PUT" : "POST", body: JSON.stringify({ ...productForm, price: Number(productForm.price), oldPrice: productForm.oldPrice ? Number(productForm.oldPrice) : null }) });
      await loadData();
      setProductForm(defaultProduct);
      setEditingId(null);
      setNotice(editingId ? "تم تحديث المنتج" : "تمت إضافة المنتج وحفظه في قاعدة البيانات");
    } catch (saveFailure) { setError(saveFailure instanceof Error ? saveFailure.message : "تعذر حفظ المنتج"); }
  };

  const removeProduct = async (id: number) => {
    if (!window.confirm("هل تريد حذف هذا المنتج نهائياً؟")) return;
    try { await api(`/api/admin/products/${id}`, { method: "DELETE" }); await loadData(); setNotice("تم حذف المنتج"); }
    catch (deleteFailure) { setError(deleteFailure instanceof Error ? deleteFailure.message : "تعذر حذف المنتج"); }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const coupon = settings.coupon;
      await api("/api/admin/settings", { method: "PUT", body: JSON.stringify({ primaryColor: settings.primaryColor, secondaryColor: settings.secondaryColor, contactUrl: settings.contactUrl || DEFAULT_CONTACT_URL, storeLogo: settings.storeLogo, couponCode: coupon?.code || null, couponDiscount: coupon?.discount || null, couponDays: coupon ? settings.couponDays : null }) });
      await loadData();
      setNotice("تم حفظ الألوان ورابط التكت وكود الخصم");
    } catch (settingsFailure) { setError(settingsFailure instanceof Error ? settingsFailure.message : "تعذر حفظ الإعدادات"); }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) { setError("تأكيد كلمة المرور غير مطابق"); return; }
    try {
      await api("/api/admin/password", { method: "PUT", body: JSON.stringify({ currentPassword, newPassword }) });
      setAuthenticated(false);
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setNotice("تم تغيير كلمة المرور. سجّل الدخول بالكلمة الجديدة.");
    } catch (passwordFailure) { setError(passwordFailure instanceof Error ? passwordFailure.message : "تعذر تغيير كلمة المرور"); }
  };

  const logout = async () => { try { await api("/api/admin/logout", { method: "POST" }); } finally { setAuthenticated(false); } };
  const coupon = settings.coupon;

  if (authenticated === null) return <div className="admin-shell" dir="rtl"><div className="admin-loading">جاري تأمين لوحة التحكم...</div></div>;
  if (!authenticated) return <div className="admin-shell" dir="rtl"><div className="admin-login"><a className="admin-back" href="/"><ArrowRight size={16} /> العودة للمتجر</a><div className="admin-brand"><span className="brand-mark"><span>ن</span></span><div><b>نوير</b><small>CONTROL / ROOM</small></div></div><ShieldCheck size={30} className="login-icon" /><h1>لوحة التحكم</h1><p>دخول محمي لإدارة المنتجات والهوية البصرية.</p><form onSubmit={login}><label>كلمة المرور<input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="أدخل كلمة المرور" /></label>{loginError && <div className="admin-error">{loginError}</div>}<button className="admin-primary" type="submit">دخول آمن <ArrowRight size={16} /></button></form><small className="admin-security-note">الجلسة مشفرة ومدة صلاحيتها 12 ساعة، ولا يتم حفظ كلمة المرور في المتصفح.</small></div></div>;

  return <div className="admin-shell" dir="rtl"><header className="admin-header"><a href="/" className="admin-brand"><span className="brand-mark"><span>ن</span></span><div><b>نوير</b><small>CONTROL / ROOM</small></div></a><div className="admin-header-actions"><span className="admin-status"><i /> جلسة محمية</span><button onClick={logout} className="admin-logout"><LogOut size={15} /> خروج</button></div></header><main className="admin-main"><div className="admin-title"><div><span className="admin-kicker">NOIR / ADMIN 01</span><h1>تحكم كامل</h1><p>المنتجات، الألوان، التكت، وكلمة المرور من مكان واحد.</p></div><a href="/" className="admin-store-link">عرض المتجر <ArrowRight size={15} /></a></div>{notice && <div className="admin-notice"><Check size={17} /> {notice}<button onClick={() => setNotice("")}><X size={14} /></button></div>}{error && <div className="admin-error admin-global-error">{error}<button onClick={() => setError("")}><X size={14} /></button></div>}<div className="admin-grid"><section className="admin-panel"><div className="panel-heading"><div><span className="admin-kicker">01 / الكتالوج</span><h2><PackagePlus size={19} /> {editingId ? "تعديل منتج" : "إضافة منتج"}</h2></div><span className="panel-count">{products.length} مضاف</span></div><form className="admin-form" onSubmit={saveProduct}><label>اسم المنتج<input required value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} placeholder="مثال: سماعة Pulse Air" /></label><div className="form-row"><label>الفئة<select value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value, categoryLabel: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>السعر <span className="input-hint">ر.س</span><input required min="1" type="number" value={productForm.price || ""} onChange={(event) => setProductForm({ ...productForm, price: Number(event.target.value) })} placeholder="299" /></label><label>السعر السابق <span className="input-hint">اختياري</span><input min="1" type="number" value={productForm.oldPrice || ""} onChange={(event) => setProductForm({ ...productForm, oldPrice: Number(event.target.value) })} placeholder="399" /></label></div><label>رابط صورة المنتج<input required type="url" value={productForm.image} onChange={(event) => setProductForm({ ...productForm, image: event.target.value })} placeholder="https://..." /></label><label>وصف مختصر<textarea required value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} placeholder="اكتب وصفاً قصيراً للمنتج..." rows={3} /></label><div className="admin-form-actions"><button className="admin-primary" type="submit">{editingId ? "حفظ التعديل" : "حفظ المنتج"} <Check size={16} /></button>{editingId && <button className="admin-secondary" type="button" onClick={() => { setEditingId(null); setProductForm(defaultProduct); }}>إلغاء</button>}</div></form></section><section className="admin-panel"><div className="panel-heading"><div><span className="admin-kicker">02 / الهوية</span><h2><Palette size={19} /> نظام الهوية الكامل</h2></div></div><form className="admin-form" onSubmit={saveSettings}><div className="color-row"><label>اللون الأساسي<input type="color" value={settings.primaryColor} onChange={(event) => setSettings({ ...settings, primaryColor: event.target.value })} /><code>{settings.primaryColor}</code></label><label>لون الإضاءة<input type="color" value={settings.secondaryColor} onChange={(event) => setSettings({ ...settings, secondaryColor: event.target.value })} /><code>{settings.secondaryColor}</code></label></div><div className="gradient-preview" style={{ background: `linear-gradient(135deg, ${settings.primaryColor}, ${settings.secondaryColor})` }}><span>معاينة دمج اللونين على كامل الموقع</span></div><label>صورة الشعار العلوية «نوير»<input required type="url" value={settings.storeLogo} onChange={(event) => setSettings({ ...settings, storeLogo: event.target.value })} placeholder="https://..." /></label><label>رابط تكت التواصل<input required type="url" value={settings.contactUrl} onChange={(event) => setSettings({ ...settings, contactUrl: event.target.value })} placeholder={DEFAULT_CONTACT_URL} /></label><div className="contact-preview"><span>زر «تواصل مع الإدارة» يفتح هذا الرابط في تبويب جديد.</span><a href={settings.contactUrl || DEFAULT_CONTACT_URL} target="_blank" rel="noreferrer">تجربة الرابط <ArrowRight size={14} /></a></div><div className="coupon-heading"><span className="admin-kicker">كود الخصم</span><span className={coupon ? "coupon-live" : "panel-count"}>{coupon ? `فعال ${coupon.discount}%` : "غير مفعل"}</span></div><div className="form-row"><label>الكود<input value={coupon?.code || ""} onChange={(event) => setSettings({ ...settings, coupon: event.target.value ? { code: event.target.value.toUpperCase(), discount: coupon?.discount || 10, expiresAt: coupon?.expiresAt || "" } : null })} placeholder="NOIR10" /></label><label>الخصم %<input min="1" max="100" type="number" value={coupon?.discount || ""} onChange={(event) => setSettings({ ...settings, coupon: { code: coupon?.code || "NOIR10", discount: Number(event.target.value), expiresAt: coupon?.expiresAt || "" } })} /></label><label>المدة يوم<input min="1" type="number" value={settings.couponDays} onChange={(event) => setSettings({ ...settings, coupon: coupon || { code: "NOIR10", discount: 10, expiresAt: "" }, couponDays: Number(event.target.value) })} /></label></div><div className="expiry-preview"><Clock3 size={16} /><span>سيتم احتساب الانتهاء من لحظة الحفظ</span></div><button className="admin-primary" type="submit">حفظ إعدادات المتجر <Check size={16} /></button></form></section></div><section className="admin-panel products-admin-list"><div className="panel-heading"><div><span className="admin-kicker">03 / المنتجات المضافة</span><h2>قائمة المنتجات</h2></div></div>{products.length ? <div className="admin-products">{products.map((product) => <div className="admin-product-row" key={product.id}><img src={product.image} alt="" /><div><strong>{product.name}</strong><small>{product.categoryLabel} · {product.price.toLocaleString("ar-SA")} ر.س</small></div><button className="edit-product" onClick={() => { setEditingId(product.id); setProductForm({ name: product.name, category: product.category, categoryLabel: product.categoryLabel, price: product.price, oldPrice: product.oldPrice, badge: product.badge, description: product.description, image: product.image, accent: product.accent }); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label={`تعديل ${product.name}`}><Pencil size={15} /></button><button className="delete-product" onClick={() => removeProduct(product.id)} aria-label={`حذف ${product.name}`}><Trash2 size={16} /></button></div>)}</div> : <div className="admin-empty">لم تتم إضافة منتجات من اللوحة بعد.</div>}</section><section className="admin-panel password-panel"><div className="panel-heading"><div><span className="admin-kicker">04 / الأمان</span><h2><ShieldCheck size={19} /> تغيير كلمة المرور</h2></div></div><form className="admin-form password-form" onSubmit={changePassword}><div className="form-row"><label>الكلمة الحالية<input required type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>الكلمة الجديدة<input required minLength={8} type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="8 أحرف أو أكثر" /></label><label>تأكيد الكلمة<input required minLength={8} type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label></div><button className="admin-primary" type="submit">تحديث كلمة المرور <ShieldCheck size={16} /></button></form><p className="security-copy">بعد التغيير تُلغى الجلسة الحالية وكل الجلسات القديمة تلقائياً.</p></section><div className="admin-warning"><ShieldCheck size={18} /><p><b>الحماية المفعّلة:</b> كلمة المرور تُخزّن بتجزئة scrypt، والجلسة HttpOnly موقعة، وتوجد حماية من التخمين المتكرر، وتُلغى الجلسات عند تغيير كلمة المرور. لا تضع كلمة المرور في ملفات الواجهة.</p></div></main></div>;
}
