export const DEFAULT_CONTACT_URL = "https://discord.com/channels/1577860874310254612/1578130922190938112";

export type PublicStoreConfig = {
  primaryColor: string;
  secondaryColor: string;
  contactUrl: string;
  storeLogo: string;
  coupon: { code: string; discount: number; expiresAt: string } | null;
};

export const DEFAULT_STORE_CONFIG: PublicStoreConfig = {
  primaryColor: "#1388ff",
  secondaryColor: "#00c2ff",
  contactUrl: DEFAULT_CONTACT_URL,
  storeLogo: "https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?auto=format&fit=crop&w=300&q=88",
  coupon: null,
};
