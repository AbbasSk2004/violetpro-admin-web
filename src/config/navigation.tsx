import type { ReactNode } from 'react';
import { ROUTE_PATHS } from '@/config/constants';

export interface NavItem {
  label: string;
  path: string;
  permission: string;
  icon: ReactNode;
}

export interface NavGroup {
  heading: string;
  items: NavItem[];
}

/**
 * Icon factory: 18px, 2px stroke, currentColor — inherits the link's
 * text color (muted idle → brand yellow when active) and centers in the
 * collapsed sidebar via the vp-nav-icon wrapper in AppLayout.
 * Children must be real JSX elements: SVG markup passed as strings
 * renders as invisible text nodes (SVG spec ignores stray text).
 */
const icon = (children: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/**
 * Sidebar navigation — canonical permission strings, grouped exactly like
 * the legacy sidebar (MIGRATION-MATRIX §3.7). Every item carries a
 * distinct contextual icon (legacy parity).
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Main',
    items: [
      {
        label: 'Dashboard',
        path: ROUTE_PATHS.dashboard,
        permission: '',
        icon: icon(
          <>
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </>
        ),
      },
    ],
  },
  {
    heading: 'Management',
    items: [
      {
        label: 'Users',
        path: ROUTE_PATHS.users,
        permission: 'view user',
        icon: icon(
          <>
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </>
        ),
      },
      {
        label: 'Companies',
        path: ROUTE_PATHS.companies,
        permission: 'view company',
        icon: icon(
          <>
            <path d="M3 21h18" />
            <path d="M5 21V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14" />
            <path d="M9 21v-6h6v6" />
          </>
        ),
      },
      {
        label: 'Company Info',
        path: ROUTE_PATHS.companyInfo,
        permission: 'view companyInfo',
        icon: icon(
          <>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </>
        ),
      },
    ],
  },
  {
    heading: 'Company Content',
    items: [
      {
        label: 'About',
        path: ROUTE_PATHS.about,
        permission: 'view about',
        icon: icon(
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </>
        ),
      },
      {
        label: 'Services',
        path: ROUTE_PATHS.services,
        permission: 'view service',
        icon: icon(
          <>
            <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
            <line x1="16" y1="8" x2="2" y2="22" />
            <line x1="17.5" y1="15" x2="9" y2="15" />
          </>
        ),
      },
      {
        label: 'Impacts',
        path: ROUTE_PATHS.impacts,
        permission: 'view impact',
        icon: icon(
          <>
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </>
        ),
      },
      {
        label: 'Mission',
        path: ROUTE_PATHS.mission,
        permission: 'view mission',
        icon: icon(
          <>
            <circle cx="12" cy="12" r="10" />
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="2" />
          </>
        ),
      },
      {
        label: 'Vision',
        path: ROUTE_PATHS.vision,
        permission: 'view vision',
        icon: icon(
          <>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </>
        ),
      },
      {
        label: 'FAQ',
        path: ROUTE_PATHS.faq,
        permission: 'view faq',
        icon: icon(
          <>
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </>
        ),
      },
    ],
  },
  {
    heading: 'Products',
    items: [
      {
        label: 'Product Categories',
        path: ROUTE_PATHS.productCategories,
        permission: 'view product_categories',
        icon: icon(
          <>
            <path d="M4 4h7v7H4z" />
            <path d="M13 4h7v7h-7z" />
            <path d="M4 13h7v7H4z" />
            <path d="M13 13h7v7h-7z" />
          </>
        ),
      },
      {
        label: 'Products',
        path: ROUTE_PATHS.products,
        permission: 'view products',
        icon: icon(
          <>
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 0 1-8 0" />
          </>
        ),
      },
    ],
  },
  {
    heading: 'Communication',
    items: [
      {
        label: 'Contact Messages',
        path: ROUTE_PATHS.contactMessages,
        permission: 'view contact',
        icon: icon(
          <>
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </>
        ),
      },
      {
        label: 'Testimonials',
        path: ROUTE_PATHS.testimonials,
        permission: 'view testimonials',
        icon: icon(
          <>
            <path d="M6.5 17h3l2-4V8H5v5h3z" />
            <path d="M15.5 17h3l2-4V8H14v5h3z" />
          </>
        ),
      },
    ],
  },
  {
    heading: 'Media',
    items: [
      {
        label: 'Gallery',
        path: ROUTE_PATHS.gallery,
        permission: 'view gallery',
        icon: icon(
          <>
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </>
        ),
      },
    ],
  },
];
