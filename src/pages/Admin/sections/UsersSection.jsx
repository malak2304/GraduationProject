import React, { useEffect, useState, useCallback } from 'react';
import { Btn, Field, Select, Panel, Table, Badge, Confirm, DataState, useToast, errMsg } from '../ui';
import { usersApi, ACCOUNT_STATUSES } from '../adminApi';
import { buildImageUrl } from '../../../utils/placeApi';
import AuthImage from '../../../components/AuthImage/AuthImage';

const statusTone = (s) =>
  ({ ACTIVE: 'green', SUSPENDED: 'amber', BANNED: 'red' }[s] || 'neutral');

const roleLabel = (roles) =>
  (roles || []).map((r) => r.replace('ROLE_', '')).join(', ') || '—';

export default function UsersSection() {
  const toast = useToast();
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0, number: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchEmail, setSearchEmail] = useState('');
  const [searchRole, setSearchRole] = useState('');
  const [searching, setSearching] = useState(false);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (p = 0) => {
    setLoading(true); setError('');
    try {
      const res = searching
        ? await usersApi.search({ email: searchEmail || undefined, role: searchRole || undefined, page: p, size: 10 })
        : await usersApi.list(p, 10);
      setData(res);
      setPage(res.number ?? p);
    } catch (e) {
      setError(errMsg(e, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, [searching, searchEmail, searchRole]);

  useEffect(() => { load(0); }, [load]);

  const runSearch = () => { setSearching(Boolean(searchEmail || searchRole)); setPage(0); };
  const clearSearch = () => { setSearchEmail(''); setSearchRole(''); setSearching(false); setPage(0); };

  // Selecting a role searches immediately — no need to press Search.
  const onRoleChange = (e) => {
    const role = e.target.value;
    setSearchRole(role);
    setSearching(Boolean(role || searchEmail));
    setPage(0);
  };

  const changeStatus = async (user, status) => {
    setBusyId(user.id);
    try {
      await usersApi.setAccountStatus(user.id, status);
      toast(`Status updated to ${status}.`);
      setData((d) => ({ ...d, content: d.content.map((u) => u.id === user.id ? { ...u, accountStatus: status } : u) }));
    } catch (e) {
      toast(errMsg(e, 'Could not update status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await usersApi.remove(toDelete.id);
      toast('User deleted.');
      setToDelete(null);
      load(page);
    } catch (e) {
      toast(errMsg(e, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Panel title={`Users (${data.totalElements || data.content.length})`}>
      {/* Search bar */}
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <Field label="Email" value={searchEmail} placeholder="search by email"
          onChange={(e) => setSearchEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runSearch()} />
        <Select label="Role" value={searchRole} onChange={onRoleChange}>
          <option value="">Any role</option>
          <option value="TOURIST">Tourist</option>
          <option value="PROVIDER">Provider</option>
          <option value="ADMIN">Admin</option>
        </Select>
        <Btn onClick={runSearch}><i className="fa-solid fa-magnifying-glass mr-2" />Search</Btn>
        {searching && <Btn variant="ghost" onClick={clearSearch}>Clear</Btn>}
      </div>

      <DataState loading={loading} error={error} empty={data.content.length === 0} emptyText="No users found.">
        <Table columns={['User', 'Email', 'Roles', 'Status', 'Change status', '']}>
          {data.content.map((u) => (
            <tr key={u.id} className="text-white/80">
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-white/10 flex items-center justify-center shrink-0">
                    <AuthImage src={buildImageUrl(u.profilePictureUrl)} alt="" className="w-full h-full object-cover"
                      placeholder={<i className="fa-solid fa-user text-white/40 text-xs" />} />
                  </div>
                  <span className="font-medium">{u.name || '—'}</span>
                </div>
              </td>
              <td className="px-3 py-3 text-white/60">{u.email}</td>
              <td className="px-3 py-3 text-white/60">{roleLabel(u.roles)}</td>
              <td className="px-3 py-3"><Badge tone={statusTone(u.accountStatus)}>{u.accountStatus || '—'}</Badge></td>
              <td className="px-3 py-3">
                <select
                  value={u.accountStatus || ''}
                  disabled={busyId === u.id}
                  onChange={(e) => changeStatus(u, e.target.value)}
                  className="rounded-lg bg-white/10 border border-white/20 px-2 py-1.5 text-white text-xs focus:outline-none [&>option]:bg-[#2a2335]"
                >
                  <option value="" disabled>—</option>
                  {ACCOUNT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </td>
              <td className="px-3 py-3">
                <div className="flex justify-end">
                  <Btn variant="danger" onClick={() => setToDelete(u)}><i className="fa-solid fa-trash" /></Btn>
                </div>
              </td>
            </tr>
          ))}
        </Table>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4 text-sm text-white/60">
          <span>Page {page + 1} of {data.totalPages}</span>
          <div className="flex gap-2">
            <Btn variant="ghost" disabled={page <= 0} onClick={() => load(page - 1)}>Prev</Btn>
            <Btn variant="ghost" disabled={page + 1 >= data.totalPages} onClick={() => load(page + 1)}>Next</Btn>
          </div>
        </div>
      </DataState>

      <Confirm
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete User"
        message={`Delete ${toDelete?.name || toDelete?.email}? This cannot be undone.`}
      />
    </Panel>
  );
}
