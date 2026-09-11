import { useCallback, useEffect, useState } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import type { ContactMessage, ContactMessageStatus, PaginationMeta } from '@/types/api';

const STATUS_OPTIONS: { value: ContactMessageStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'read', label: 'Read' },
  { value: 'replied', label: 'Replied' },
];

// WhatsApp deep links need a bare digit string (country code included, no
// "+", spaces or dashes). An empty result → render plain text rather than a
// wa.me link that goes nowhere.
function toWhatsAppNumber(phone: string): string {
  return phone.replace(/\D/g, '');
}

export default function ContactMessagesPage() {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { sites, selectedCompanyId } = useCompanyScope();
  const toast = useToast();

  const [rows, setRows] = useState<ContactMessage[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);

  // Status changes are gated on `edit contact` (super admins bypass; platform
  // and tenant roles pass when granted it). The backend re-checks the same
  // permission and enforces tenancy, so this only governs which control shows.
  const canChangeStatus = hasPermission('edit contact');

  // Legacy contact.php: the inbox honors the company selector
  // (getContactFilter / getContactUserFilter).
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.contactMessages.list(selectedCompanyId, { page: currentPage, perPage });
      setRows(result.data);
      setMeta(result.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId, currentPage, perPage]);

  useEffect(() => {
    void load();
  }, [load]);

  // Filter reset: a new company scope invalidates the current page.
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCompanyId]);

  const siteName = (siteId: number) =>
    sites.find((s) => s.companiesInfo_id === siteId)?.company_name ?? `#${siteId}`;

  const changeStatus = async (message: ContactMessage, status: ContactMessageStatus) => {
    const previous = rows;
    setRows((list) =>
      list.map((m) => (m.message_id === message.message_id ? { ...m, status } : m)),
    );
    try {
      await api.contactMessages.setStatus(message.message_id, status);
    } catch (err) {
      setRows(previous);
      toast.error(normalizeApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.contactMessages.remove(deleteTarget.message_id);
      toast.success('Contact message deleted successfully');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const badgeClass = (status: ContactMessageStatus) =>
    status === 'new'
      ? 'vp-badge vp-badge-new'
      : status === 'replied'
        ? 'vp-badge vp-badge-replied'
        : 'vp-badge vp-badge-read';

  const columns: Column<ContactMessage>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => row.name,
      sortValue: (row) => row.name,
      searchValue: (row) => `${row.name} ${row.email}`,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => (
        <a className="vp-link" href={`mailto:${row.email}`}>
          {row.email}
        </a>
      ),
      sortValue: (row) => row.email,
      searchValue: (row) => row.email,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => {
        const wa = toWhatsAppNumber(row.phone);
        return wa ? (
          <a
            className="vp-link"
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {row.phone}
          </a>
        ) : (
          row.phone
        );
      },
      sortValue: (row) => row.phone,
      searchValue: (row) => row.phone,
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (row) => (row.subject.length > 40 ? `${row.subject.slice(0, 40)}…` : row.subject),
      sortValue: (row) => row.subject,
      searchValue: (row) => row.subject,
    },
    {
      key: 'site',
      header: 'Company Info',
      render: (row) => siteName(row.companiesInfo_id),
      sortValue: (row) => siteName(row.companiesInfo_id),
      searchValue: (row) => siteName(row.companiesInfo_id),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        canChangeStatus ? (
          <select
            className="vp-input vp-select"
            style={{ width: 'auto', padding: '4px 8px' }}
            value={row.status}
            onChange={(e) =>
              void changeStatus(row, e.target.value as ContactMessageStatus)
            }
            aria-label={`Status for message ${row.message_id}`}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <span className={badgeClass(row.status)}>
            {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
          </span>
        ),
      sortValue: (row) => row.status,
      searchValue: (row) => row.status,
    },
    {
      key: 'created_at',
      header: 'Date',
      render: (row) => new Date(row.created_at).toLocaleString(),
      sortValue: (row) => row.created_at,
      searchValue: (row) => new Date(row.created_at).toLocaleString(),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <button
          type="button"
          className="vp-btn-icon vp-btn-icon-danger"
          title="Delete message"
          aria-label={`Delete message ${row.message_id}`}
          disabled={!hasPermission('delete contact')}
          onClick={() => setDeleteTarget(row)}
        >
          🗑
        </button>
      ),
    },
  ];

  if (error) {
    return (
      <div className="vp-page">
        <div className="vp-error-state">
          <p>{error}</p>
          <button type="button" className="vp-btn vp-btn-ghost" onClick={() => void load()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="vp-page">
      <div className="vp-page-header">
        <div>
          <h1 className="vp-page-title">Contact Messages</h1>
          <p className="vp-page-subtitle">
            Inbox of portfolio client inquiries.
            {!canChangeStatus && user && (
              <> You have read-only access to message statuses.</>
            )}
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.message_id}
        loading={loading}
        emptyMessage="No contact messages found."
        showRowNumbers
        currentPage={currentPage}
        perPage={perPage}
        totalRows={meta?.total ?? 0}
        onPageChange={setCurrentPage}
        onPerPageChange={(next) => {
          setPerPage(next);
          setCurrentPage(1);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete the message from "${deleteTarget?.name}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
