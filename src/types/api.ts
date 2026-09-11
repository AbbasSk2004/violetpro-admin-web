// ── Core enums & shapes (mirror company-backend models exactly) ──

export type UserType = 'super admin' | 'admin employee' | 'admin company' | 'employee';

export type ContactMessageStatus = 'new' | 'read' | 'replied';

export type TestimonialStatus = 'pending' | 'active';

export interface Permission {
  permissions_id: number;
  permissions_name: string;
  module_name: string;
  pivot?: { users_id: number; permissions_id: number };
}

export interface CompanyRef {
  company_id: number;
  name: string;
  email?: string;
  phone?: string;
  status?: boolean;
  pivot?: Record<string, unknown>;
}

export interface Company {
  company_id: number;
  name: string;
  email: string;
  phone: string;
  status: boolean;
}

/** Site-scoped slim shape embedded in pool-module relations (snake-cased). */
export interface CompanyInfoRef {
  companiesInfo_id: number;
  company_name: string;
  status: boolean;
  pivot?: Record<string, unknown>;
}

export interface CompanyInfo {
  companiesInfo_id: number;
  company_name: string;
  header_image: string;
  about_us_title: string | null;
  mission_title: string | null;
  vision_title: string | null;
  our_services_title: string | null;
  impacts_title: string | null;
  products_title: string | null;
  faq_title: string | null;
  gallery_title: string | null;
  contact_title: string;
  status: boolean;
  companies?: CompanyRef[];
}

export interface User {
  users_id: number;
  username: string;
  email: string;
  user_type: UserType;
  status: boolean;
  permissions?: Permission[];
  companies?: CompanyRef[];
}

/** POST /api/login response (flat, custom shape). */
export interface LoginResponse {
  user: {
    id: number;
    username: string;
    email: string;
    role: UserType;
    companies: { id: number; name: string }[];
    permissions: string[];
  };
  token: string;
}

/** GET /api/me response (raw model shape). */
export interface MeResponse extends User {}

// ── Content models ──

export interface About {
  about_id: number;
  text: string;
  image: string;
  status: boolean;
  company_infos?: CompanyInfoRef[];
}

export interface Service {
  services_id: number;
  image: string;
  title: string;
  sub_title: string;
  status: boolean;
  company_infos?: CompanyInfoRef[];
}

export interface Impact {
  impacts_id: number;
  impact_name: string;
  number: number;
  image: string;
  status: boolean;
  company_infos?: CompanyInfoRef[];
}

export interface Faq {
  faq_id: number;
  companiesInfo_id: number;
  question: string;
  answer: string;
  status: boolean;
}

export interface GalleryItem {
  gallery_id: number;
  companiesinfo_id: number;
  image: string;
  title: string;
}

export interface Mission {
  mission_id: number;
  companiesinfo_id: number;
  title: string;
  description: string;
  image: string;
  status: boolean;
}

export interface Vision {
  vision_id: number;
  companiesinfo_id: number;
  title: string;
  description: string;
  image: string;
  status: boolean;
}

export interface ProductCategory {
  category_id: number;
  companiesinfo_id: number;
  title: string;
  description: string | null;
  image: string;
  status: boolean;
  products_count?: number;
}

export interface ProductImage {
  image_id: number;
  products_id: number;
  sub_image_1: string | null;
  sub_image_2: string | null;
  sub_image_3: string | null;
}

export interface Product {
  products_id: number;
  category_id: number;
  companiesinfo_id: number;
  title: string;
  products_name: string;
  description: string;
  image: string;
  status: boolean;
  category?: { category_id: number; title: string };
  images?: ProductImage | null;
}

export interface ContactMessage {
  message_id: number;
  companiesInfo_id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  created_at: string;
}

export interface Testimonial {
  testimonials_id: number;
  companiesinfo_id: number;
  company_id: number | null;
  client_name: string;
  email: string;
  phone_number: string | null;
  testimonial: string;
  client_image: string | null;
  rating: number;
  status: TestimonialStatus;
  created_at: string;
}

// ── API plumbing ──

/** Laravel-style pagination metadata returned by every index endpoint. */
export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

/** Standard paginated index payload: rows in `data`, math in `meta`. */
export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface UploadResponse {
  message: string;
  path: string;
  url: string;
}

/** Laravel validation / business-rule error body. */
export interface ApiErrorPayload {
  message?: string;
  errors?: Record<string, string[]>;
}
