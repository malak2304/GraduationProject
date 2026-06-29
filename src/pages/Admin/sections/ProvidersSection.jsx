import React, { useEffect, useState, useCallback } from 'react';
import { Btn, Field, Select, Panel, Table, Badge, Modal, DataState, useToast, errMsg } from '../ui';
import { providersApi, PROVIDER_STATUSES, SERVICE_CODES, fetchBlobUrl } from '../adminApi';
import { buildImageUrl } from '../../../utils/placeApi';
import AuthImage from '../../../components/AuthImage/AuthImage';

const statusTone = (s) =>
  ({ APPROVED: 'green', PENDING: 'amber', REJECTED: 'red' }[s] || 'neutral');

/* The list response may nest the user under userResponseDto / user, so read
 * name, picture and roles from whichever place actually carries them. */
const provName = (p) => p.name || p.userResponseDto?.name || p.user?.name || p.fullName || '—';
const provPic = (p) => p.profilePictureUrl || p.userResponseDto?.profilePictureUrl || p.user?.profilePictureUrl;
const provRoles = (p) => {
  const roles = p.roles || p.userResponseDto?.roles || p.user?.roles || [];
  const labels = roles.map((r) => r.replace('ROLE_', ''));
  return labels.length ? labels.join(', ') : 'PROVIDER';
};

export default function ProvidersSection() {
  const toast = useToast();
  const [filters, setFilters] = useState({ status: '', serviceCode: '', isAvailable: '' });
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0, number: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rejectFor, setRejectFor] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async (p = 0) => {
    setLoading(true); setError('');
    try {
      const res = await providersApi.list({
        status: filters.status || undefined,
        serviceCode: filters.serviceCode || undefined,
        isAvailable: filters.isAvailable === '' ? undefined : filters.isAvailable === 'true',
        page: p, size: 10,
      });
      setData(res);
      setPage(res.number ?? p);
    } catch (e) {
      setError(errMsg(e, 'Could not load providers.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(0); }, [load]);

  const openDetail = async (p) => {
    const providerId = p.id;
    setDetail({ loading: true });
    setDetailLoading(true);
    try {
      const d = await providersApi.getOne(providerId);
      setDetail(d);
    } catch (e) {
      toast(errMsg(e, 'Could not load provider.'), 'error');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const approve = async (providerId) => {
    setActionBusy(true);
    try {
      await providersApi.approve(providerId);
      toast('Provider approved.');
      setDetail(null);
      load(page);
    } catch (e) {
      toast(errMsg(e, 'Approve failed.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const reject = async () => {
    if (!rejectReason.trim()) { toast('A rejection reason is required.', 'error'); return; }
    setActionBusy(true);
    try {
      await providersApi.reject(rejectFor, rejectReason.trim());
      toast('Provider rejected.');
      setRejectFor(null); setRejectReason(''); setDetail(null);
      load(page);
    } catch (e) {
      toast(errMsg(e, 'Reject failed.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <Panel title={`Providers (${data.totalElements})`}>
      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <Select label="Status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">Any status</option>
          {PROVIDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select label="Service" value={filters.serviceCode} onChange={(e) => setFilters({ ...filters, serviceCode: e.target.value })}>
          <option value="">Any service</option>
          {SERVICE_CODES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select label="Available" value={filters.isAvailable} onChange={(e) => setFilters({ ...filters, isAvailable: e.target.value })}>
          <option value="">Any</option>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </Select>
      </div>

      <DataState loading={loading} error={error} empty={data.content.length === 0} emptyText="No providers found.">
        <Table columns={['Provider', 'Email', 'Roles', 'Status', '']}>
          {data.content.map((p) => (
            <tr key={p.id} className="text-white/80">
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-white/10 flex items-center justify-center shrink-0">
                    <AuthImage src={buildImageUrl(provPic(p))} alt="" className="w-full h-full object-cover"
                      placeholder={<i className="fa-solid fa-user text-white/40 text-xs" />} />
                  </div>
                  <span className="font-medium">{provName(p)}</span>
                </div>
              </td>
              <td className="px-3 py-3 text-white/60">{p.email || p.userResponseDto?.email}</td>
              <td className="px-3 py-3 text-white/60">{provRoles(p)}</td>
              <td className="px-3 py-3"><Badge tone={statusTone(p.accountStatus || p.providerStatus)}>{p.accountStatus || p.providerStatus || '—'}</Badge></td>
              <td className="px-3 py-3">
                <div className="flex justify-end">
                  <Btn variant="ghost" onClick={() => openDetail(p)}>View</Btn>
                </div>
              </td>
            </tr>
          ))}
        </Table>

        <div className="flex items-center justify-between mt-4 text-sm text-white/60">
          <span>Page {page + 1} of {data.totalPages}</span>
          <div className="flex gap-2">
            <Btn variant="ghost" disabled={page <= 0} onClick={() => load(page - 1)}>Prev</Btn>
            <Btn variant="ghost" disabled={page + 1 >= data.totalPages} onClick={() => load(page + 1)}>Next</Btn>
          </div>
        </div>
      </DataState>

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Provider details" maxWidth="max-w-4xl">
        {detailLoading || detail?.loading ? (
          <div className="py-10 text-center"><i className="fa-solid fa-spinner animate-spin text-white/60 text-2xl" /></div>
        ) : detail ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden bg-white/10 flex items-center justify-center">
                <AuthImage src={buildImageUrl(detail.userResponseDto?.profilePictureUrl)} alt="" className="w-full h-full object-cover"
                  placeholder={<i className="fa-solid fa-user text-white/40 text-xl" />} />
              </div>
              <div>
                <p className="text-white font-semibold">{detail.userResponseDto?.name}</p>
                <p className="text-white/55 text-sm">{detail.userResponseDto?.email}</p>
                <div className="mt-1"><Badge tone={statusTone(detail.providerStatus)}>{detail.providerStatus}</Badge></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Service" value={detail.serviceCode} />
              <Info label="Experience" value={detail.experienceYears != null ? `${detail.experienceYears} yrs` : '—'} />
              <Info label="Rate / hour" value={detail.ratePerHour != null ? `$${detail.ratePerHour}` : null} />
              <Info label="Rate / day" value={detail.ratePerDay != null ? `$${detail.ratePerDay}` : null} />
              <Info label="Rating" value={`${detail.averageRating ?? 0} (${detail.totalReviews ?? 0})`} />
              <Info label="Bookings" value={`${detail.completedBookings ?? 0}/${detail.totalBookings ?? 0}`} />
              <Info label="National ID" value={detail.nationalId} />
              <Info label="Available" value={detail.isAvailable ? 'Yes' : 'No'} />
            </div>

            {detail.bio && <Info label="Bio" value={detail.bio} />}
            {(detail.languages?.length > 0) && (
              <Info label="Languages" value={detail.languages.map((l) => l.nameEn).join(', ')} />
            )}
            {detail.rejectionReason && <Info label="Rejection reason" value={detail.rejectionReason} />}

            {/* ID documents — GET each URL with the admin token, shown inline. */}
            {(detail.nationalIdFrontUrl || detail.nationalIdBackUrl) && (
              <div>
                <p className="text-white/45 text-xs mb-2">National ID</p>
                <div className="flex gap-3">
                  {detail.nationalIdFrontUrl && <IdImage label="Front" url={detail.nationalIdFrontUrl} />}
                  {detail.nationalIdBackUrl && <IdImage label="Back" url={detail.nationalIdBackUrl} />}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 mt-2 border-t border-white/10 pt-4">
              <Btn variant="danger" disabled={actionBusy} onClick={() => { setRejectFor(detail.id); setRejectReason(''); }}>Reject</Btn>
              <Btn variant="success" disabled={actionBusy} onClick={() => approve(detail.id)}>Approve</Btn>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Reject reason modal */}
      <Modal open={!!rejectFor} onClose={() => setRejectFor(null)} title="Reject provider" maxWidth="max-w-md">
        <Field label="Rejection reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why..." />
        <div className="flex justify-end gap-3 mt-5">
          <Btn variant="ghost" onClick={() => setRejectFor(null)}>Cancel</Btn>
          <Btn variant="danger" disabled={actionBusy} onClick={reject}>{actionBusy ? '...' : 'Reject'}</Btn>
        </div>
      </Modal>
    </Panel>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-white/45 text-xs">{label}</p>
      <p className="text-white/85">{value ?? '—'}</p>
    </div>
  );
}

/**
 * Loads a protected ID image via the auth token (blob URL) and renders a
 * thumbnail. Clicking opens the full image in a new tab using the local blob
 * URL, which needs no auth header — so it never bounces to the ngrok/login page.
 */
function IdImage({ label, url }) {
  const [src, setSrc] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error

  useEffect(() => {
    if (!url) { setState('error'); return; }
    let alive = true;
    let objectUrl;
    setState('loading');
    fetchBlobUrl(url)
      .then((u) => { if (alive) { objectUrl = u; setSrc(u); setState('ready'); } else { URL.revokeObjectURL(u); } })
      .catch(() => { if (alive) setState('error'); });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url]);

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => src && window.open(src, '_blank', 'noopener')}
        disabled={state !== 'ready'}
        className="w-40 h-28 rounded-xl overflow-hidden bg-white/10 border border-white/15 flex items-center justify-center hover:border-white/40 transition disabled:cursor-default"
      >
        {state === 'loading' && <i className="fa-solid fa-spinner animate-spin text-white/50" />}
        {state === 'error' && <i className="fa-solid fa-image text-white/30 text-xl" />}
        {state === 'ready' && <img src={src} alt={`ID ${label}`} className="w-full h-full object-cover" />}
      </button>
      <span className="text-white/45 text-xs">{label}{state === 'error' ? ' (unavailable)' : ''}</span>
    </div>
  );
}
