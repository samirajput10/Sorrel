/** Category slugs are managed in the admin, so any URL-safe string. */
export type CategorySlug = string;

export interface Category {
  slug: CategorySlug;
  name: string;
  /** Short line for tiles and menus. */
  blurb: string;
  /** Longer copy for the category landing page and meta description. */
  description: string;
  image: string;
}

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
}

export interface SizeOption {
  id: string;
  name: string;
  /** Added to the base price, in cents. */
  priceDelta: number;
  note?: string;
}

/**
 * Free-form tags. A few drive storefront badges: "new", "bestseller", "limited".
 */
export type ProductTag = string;

export type ProductStatus = "active" | "draft";

export interface ProductImageRecord {
  id: string;
  url: string;
  alt: string;
  /** When set, the image belongs to one colourway; otherwise it is shared. */
  colorId?: string;
  width?: number;
  height?: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  status: ProductStatus;
  featured: boolean;
  brand: string;
  sku: string;
  category: CategorySlug;
  tagline: string;
  description: string;
  highlights: string[];
  materials: string;
  dimensions: string;
  care: string;
  /** Base price in cents. */
  price: number;
  /** Original price in cents when the product is on sale. */
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  /** Units sold in the last 90 days, drives "best selling" sort. */
  popularity: number;
  /** ISO date the product was added to the catalogue. */
  createdAt: string;
  colors: ColorOption[];
  sizes?: SizeOption[];
  /** Stock per variant key (see variantKey). Missing keys are out of stock. */
  stock: Record<string, number>;
  /** Sum of `stock`, maintained atomically alongside it for sorting and filtering. */
  totalStock: number;
  /** A variant at or below this level counts as low stock. */
  lowStockThreshold: number;
  tags: ProductTag[];
  /** First image is the primary image. */
  images: ProductImageRecord[];
  updatedAt?: string;
}

export interface ProductImage {
  src: string;
  alt: string;
}

export interface Review {
  id: string;
  author: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  date: string;
}

export type SortKey = "featured" | "best-selling" | "newest" | "price-asc" | "price-desc" | "rating";

export interface ProductQuery {
  q?: string;
  category?: CategorySlug;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  onSale?: boolean;
  sort?: SortKey;
  page?: number;
  perPage?: number;
}

export interface ProductQueryResult {
  items: Product[];
  total: number;
  page: number;
  pageCount: number;
  perPage: number;
}

/** Minimal product shape shipped to the client for search, wishlist and recently viewed. */
export interface ProductSummary {
  slug: string;
  name: string;
  category: CategorySlug;
  categoryName: string;
  price: number;
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  image: string;
  colorCount: number;
  tags: ProductTag[];
}
