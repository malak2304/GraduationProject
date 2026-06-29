import React, { useEffect, useState, useCallback } from 'react';
import { Btn, Field, Panel, Table, Modal, Confirm, DataState, useToast, errMsg } from '../ui';
import { categoriesApi } from '../adminApi';
import { buildImageUrl } from '../../../utils/placeApi';
import AuthImage from '../../../components/AuthImage/AuthImage';

export default function CategoriesSection() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nameEn: '', nameAr: '', displayOrder: 0 });
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await categoriesApi.list();
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(errMsg(e, 'Could not load categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm({ nameEn: '', nameAr: '', displayOrder: 0 }); setImage(null); setEditing({}); };
  const openEdit = (row) => {
    setForm({ nameEn: row.nameEn || '', nameAr: row.nameAr || '', displayOrder: row.displayOrder ?? 0 });
    setImage(null);
    setEditing(row);
  };

  const save = async () => {
    if (!form.nameEn.trim()) { toast('Name (EN) is required.', 'error'); return; }
    if (!editing?.id && !image) { toast('An icon image is required for a new category.', 'error'); return; }
    setSaving(true);
    try {
      const payload = { nameEn: form.nameEn, nameAr: form.nameAr, displayOrder: Number(form.displayOrder) || 0 };
      if (editing?.id) {
        await categoriesApi.update(editing.id, payload, image);
      } else {
        await categoriesApi.create(payload, image);
      }
      toast('Category saved.');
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
      await categoriesApi.remove(toDelete.id);
      toast('Category deleted.');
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
      title="Categories"
      action={<Btn variant="brand" onClick={openNew}><i className="fa-solid fa-plus mr-2" />Add</Btn>}
    >
      <DataState loading={loading} error={error} empty={rows.length === 0} emptyText="No categories yet.">
        <Table columns={['Icon', 'Name (EN)', 'Name (AR)', 'Order', '']}>
          {rows.map((r) => (
            <tr key={r.id} className="text-white/80">
              <td className="px-3 py-3">
                <AuthImage src={buildImageUrl(r.iconUrl)} alt="" className="w-9 h-9 object-contain"
                  placeholder={<i className="fa-solid fa-image text-white/30" />} />
              </td>
              <td className="px-3 py-3">{r.nameEn}</td>
              <td className="px-3 py-3" dir="rtl">{r.nameAr}</td>
              <td className="px-3 py-3 text-white/50">{r.displayOrder ?? '—'}</td>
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

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Category' : 'New Category'}>
        <div className="flex flex-col gap-4">
          <Field label="Name (English)" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
          <Field label="Name (Arabic)" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} dir="rtl" />
          <Field label="Display order" type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} />
          <label className="flex flex-col gap-1.5">
            <span className="text-white/70 text-xs font-medium">Icon image {editing?.id && <span className="text-white/40">(only when changing)</span>}</span>
            <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)}
              className="text-white/70 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-white file:text-sm" />
          </label>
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
        title="Delete Category"
        message={`Delete "${toDelete?.nameEn}"? This cannot be undone.`}
      />
    </Panel>
  );
}
