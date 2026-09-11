import type { UserType } from '@/types/api';

/** Upload module names accepted by POST /api/uploads. */
export const UPLOAD_MODULES = {
  gallery: 'gallery',
  mission: 'mission',
  vision: 'vision',
  testimonials: 'testimonials',
  productCategories: 'product-categories',
  products: 'products',
  about: 'about',
  services: 'services',
  impacts: 'impacts',
  companyInfo: 'company-info',
} as const;

export type UploadModule =
  (typeof UPLOAD_MODULES)[keyof typeof UPLOAD_MODULES];

export const ROUTE_PATHS = {
  login: '/login',
  dashboard: '/',
  users: '/users',
  companies: '/companies',
  companyInfo: '/company-info',
  about: '/about',
  services: '/services',
  impacts: '/impacts',
  faq: '/faq',
  gallery: '/gallery',
  mission: '/mission',
  vision: '/vision',
  productCategories: '/product-categories',
  products: '/products',
  contactMessages: '/contact-messages',
  testimonials: '/testimonials',
} as const;

export const USER_TYPE_LABELS: Record<UserType, string> = {
  'super admin': 'Super Admin',
  'admin employee': 'Admin Employee',
  'admin company': 'Admin Company',
  employee: 'Employee',
};

export const STORAGE_KEYS = {
  token: 'violetpro_token',
  user: 'violetpro_user',
  selectedCompanyId: 'violetpro_selected_company',
  sidebarCollapsed: 'violetpro_sidebar_collapsed',
} as const;
