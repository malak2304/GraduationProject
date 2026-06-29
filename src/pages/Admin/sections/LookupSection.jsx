import React, { useEffect, useState, useCallback } from 'react';
import { Btn, Field, Panel, Table, Modal, Confirm, DataState, useToast, errMsg } from '../ui';

/**
 * Generic CRUD section for the simple lookup resources (Services, Languages)
 * which all share the { nameAr, nameEn, code } shape.
 */
export default function LookupSection({ title, singular, api }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(null); // row or {} (new) or null
  const [form, setForm] = useState({ nameEn: '', nameAr: '', code: '' });
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await api.list();
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(errMsg(e, `Could not load ${title.toLowerCase()}.`));
    } finally {
      setLoading(false);
    }
  }, [api, title]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm({ nameEn: '', nameAr: '', code: '' }); setEditing({}); };
  const openEdit = (row) => {
    setForm({ nameEn: row.nameEn || '', nameAr: row.nameAr || '', code: row.code || '' });
    setEditing(row);
  };

  const save = async () => {
    if (!form.nameEn.trim() || !form.code.trim()) {
      toast('Name (EN) and code are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing?.id) await api.update(editing.id, form);
      else await api.create(form);
      toast(`${singular} saved.`);
      setEditing(null);
      load();
    } catch (e) {
      toast(errMsg(e, 'Save failed.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.remove(toDelete.id);
      toast(`${singular} deleted.`);
      setToDelete(null);
      load();
    } catch (e) {
      toast(errMsg(e, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Panel
      title={title}
      action={<Btn variant="brand" onClick={openNew}><i className="fa-solid fa-plus mr-2" />Add</Btn>}
    >
      <DataState loading={loading} error={error} empty={rows.length === 0} emptyText={`No ${title.toLowerCase()} yet.`}>
        <Table columns={['ID', 'Name (EN)', 'Name (AR)', 'Code', '']}>
          {rows.map((r) => (
            <tr key={r.id} className="text-white/80">
              <td className="px-3 py-3 text-white/40">{r.id}</td>
              <td className="px-3 py-3">{r.nameEn}</td>
              <td className="px-3 py-3" dir="rtl">{r.nameAr}</td>
              <td className="px-3 py-3"><code className="text-white/60">{r.code}</code></td>
              <td className="px-3 py-3">
                <div className="flex justify-end gap-2">
                  <Btn variant="ghost" onClick={() => openEdit(r)}><i className="fa-solid fa-pen" /></Btn>
                  <Btn variant="danger" onClick={() => setToDelete(r)}><i className="fa-solid fa-trash" /></Btn>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </DataState>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${singular}` : `New ${singular}`}>
        <div className="flex flex-col gap-4">
          <Field label="Name (English)" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
          <Field label="Name (Arabic)" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} dir="rtl" />
          <Field label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. GUIDE" />
          <div className="flex justify-end gap-3 mt-2">
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={`Delete ${singular}`}
        message={`Are you sure you want to delete "${toDelete?.nameEn || toDelete?.code}"? This cannot be undone.`}
      />
    </Panel>
  );
}
