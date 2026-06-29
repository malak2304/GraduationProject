import React, { useState, useEffect, useCallback } from 'react';
import { Btn, Select, Panel, Table, Badge, DataState, useToast, errMsg } from '../ui';
import { issuesApi, ISSUE_STATUSES } from '../adminApi';

const statusTone = (s) =>
  ({ OPEN: 'blue', UNDER_INVESTIGATION: 'amber', RESOLVED: 'green', CLOSED: 'neutral' }[s] || 'neutral');

const normalize = (s) => (s || '').toString().trim().toUpperCase().replace(/[\s-]+/g, '_');

const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function IssuesSection() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(null);

  const load = useCallback(async (status = filter) => {
    setLoading(true); setError('');
    try {
      const data = await issuesApi.list(status);
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(errMsg(e, 'Could not load issues.'));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  // Load all issues as soon as the page opens (and whenever the filter changes).
  useEffect(() => { load(filter); }, [load, filter]);

  const changeStatus = async (issue, next) => {
    setBusy(issue.issueNumber);
    try {
      await issuesApi.setStatus(issue.issueNumber, next);
      toast(`Issue ${issue.issueNumber} → ${next}.`);
      setRows((rs) =>
        // Drop it from the list if it no longer matches the active filter.
        filter && next !== filter
          ? rs.filter((r) => r.issueNumber !== issue.issueNumber)
          : rs.map((r) => (r.issueNumber === issue.issueNumber ? { ...r, status: next } : r)));
    } catch (e) {
      toast(errMsg(e, 'Could not update issue.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title={`Issues (${rows.length})`}
      action={
        <div className="flex items-end gap-3">
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Btn variant="ghost" onClick={() => load(filter)}><i className="fa-solid fa-rotate-right mr-2" />Refresh</Btn>
        </div>
      }
    >
      <DataState loading={loading} error={error} empty={rows.length === 0} emptyText="No issues here.">
        <Table columns={['Issue #', 'Place', 'Tourist', 'Description', 'Date', 'Status', 'Change status']}>
          {rows.map((it, i) => (
            <tr key={it.issueNumber || i} className="text-white/80">
              <td className="px-3 py-3 font-medium">{it.issueNumber || '—'}</td>
              <td className="px-3 py-3">{it.placeNameEn || it.placeNameAr || '—'}</td>
              <td className="px-3 py-3">
                <div>{it.touristName || '—'}</div>
                {it.touristEmail && <div className="text-white/40 text-xs">{it.touristEmail}</div>}
              </td>
              <td className="px-3 py-3 text-white/60 max-w-xs truncate" title={it.description}>{it.description || '—'}</td>
              <td className="px-3 py-3 text-white/55 whitespace-nowrap">{fmtDate(it.issueDate || it.updatedAt)}</td>
              <td className="px-3 py-3"><Badge tone={statusTone(normalize(it.status))}>{it.status || '—'}</Badge></td>
              <td className="px-3 py-3">
                <select
                  value={normalize(it.status) || ''}
                  disabled={busy === it.issueNumber}
                  onChange={(e) => changeStatus(it, e.target.value)}
                  className="rounded-lg bg-white/10 border border-white/20 px-2 py-1.5 text-white text-xs focus:outline-none [&>option]:bg-[#2a2335]"
                >
                  <option value="" disabled>—</option>
                  {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </Table>
      </DataState>
    </Panel>
  );
}
