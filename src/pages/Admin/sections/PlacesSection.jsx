import React, { useEffect, useState, useCallback } from 'react';
import { Btn, Field, Select, Panel, Table, Modal, Confirm, DataState, useToast, errMsg } from '../ui';
import { placesApi, categoriesApi } from '../adminApi';
import { mapPlaceSummary, DEFAULT_PLACE_IMAGE } from '../../../utils/placeApi';
import AuthImage from '../../../components/AuthImage/AuthImage';

const EMPTY = {
  nameEn: '', nameAr: '', descriptionEn: '', descriptionAr: '',
  governorateEn: '', governorateAr: '', latitude: '', longitude: '',
  categoryId: '', openTime: '', closeTime: '', bookingUrl: '',
  prices: [],
};

/* Visitor ticket enums + their Arabic labels (the payload needs both). */
const CATEGORY_AR = { ADULT: 'بالغ', STUDENT: 'طالب', CHILD: 'طفل' };
const NATIONALITY_AR = { EGYPTIAN: 'مصري', FOREIGNER: 'أجنبي', ARAB: 'عربي' };
const VISITOR_CATEGORIES = Object.keys(CATEGORY_AR);
const NATIONALITIES = Object.keys(NATIONALITY_AR);
const newPriceRow = () => ({ visitorCategoryEn: 'ADULT', visitorNationalityEn: 'FOREIGNER', price: '' });

/* "HH:mm" from a <input type=time> → "HH:mm:ss" as the API expects. */
const toApiTime = (t) => (t ? (t.length === 5 ? `${t}:00` : t) : undefined);

export default function PlacesSection() {
  const toast = useToast();
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0, number: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [categories, setCategories] = useState([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (p = 0) => {
    setLoading(true); setError('');
    try {
      const res = await placesApi.list(p, 10);
      setData(res);
      setPage(res.number ?? p);
    } catch (e) {
      setError(errMsg(e, 'Could not load places.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(0); }, [load]);
  useEffect(() => { categoriesApi.list().then((d) => setCategories(Array.isArray(d) ? d : [])).catch(() => {}); }, []);

  const openAdd = () => { setForm(EMPTY); setImages([]); setAdding(true); };

  const addPrice = () => setForm((f) => ({ ...f, prices: [...f.prices, newPriceRow()] }));
  const updatePrice = (i, key, val) =>
    setForm((f) => ({ ...f, prices: f.prices.map((p, idx) => (idx === i ? { ...p, [key]: val } : p)) }));
  const removePrice = (i) =>
    setForm((f) => ({ ...f, prices: f.prices.filter((_, idx) => idx !== i) }));

  const save = async () => {
    if (!form.nameEn.trim()) { toast('Name (EN) is required.', 'error'); return; }
    if (images.length === 0) { toast('At least one image is required.', 'error'); return; }
    setSaving(true);
    try {
      // Build the place object; drop empty optional fields, coerce numbers.
      const place = {
        nameEn: form.nameEn, nameAr: form.nameAr,
        descriptionEn: form.descriptionEn, descriptionAr: form.descriptionAr,
        governorateEn: form.governorateEn, governorateAr: form.governorateAr,
        bookingUrl: form.bookingUrl || undefined,
        openTime: toApiTime(form.openTime),
        closeTime: toApiTime(form.closeTime),
        latitude: form.latitude !== '' ? Number(form.latitude) : undefined,
        longitude: form.longitude !== '' ? Number(form.longitude) : undefined,
        categoryId: form.categoryId !== '' ? Number(form.categoryId) : undefined,
        prices: form.prices
          .filter((p) => p.price !== '' && p.visitorCategoryEn && p.visitorNationalityEn)
          .map((p) => ({
            visitorCategoryEn: p.visitorCategoryEn,
            visitorNationalityEn: p.visitorNationalityEn,
            visitorCategoryAr: CATEGORY_AR[p.visitorCategoryEn] || p.visitorCategoryEn,
            visitorNationalityAr: NATIONALITY_AR[p.visitorNationalityEn] || p.visitorNationalityEn,
            price: Number(p.price),
          })),
      };
      await placesApi.create(place, images);
      toast('Place added.');
      setAdding(false);
      load(0);
    } catch (e) {
      toast(errMsg(e, 'Could not add place.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await placesApi.remove(toDelete.id);
      toast('Place deleted.');
      setToDelete(null);
      load(page);
    } catch (e) {
      toast(errMsg(e, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const rows = data.content.map(mapPlaceSummary);

  return (
    <Panel
      title={`Places (${data.totalElements})`}
      action={<Btn variant="brand" onClick={openAdd}><i className="fa-solid fa-plus mr-2" />Add place</Btn>}
    >
      <DataState loading={loading} error={error} empty={rows.length === 0} emptyText="No places yet.">
        <Table columns={['', 'Name', 'Governorate', 'Rating', '']}>
          {rows.map((p) => (
            <tr key={p.id} className="text-white/80">
              <td className="px-3 py-3">
                <AuthImage src={p.image} alt="" fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-14 h-10 rounded-lg object-cover" />
              </td>
              <td className="px-3 py-3">
                <div className="font-medium">{p.name}</div>
                <div className="text-white/40 text-xs" dir="rtl">{p.nameAr}</div>
              </td>
              <td className="px-3 py-3 text-white/60">{p.governorate}</td>
              <td className="px-3 py-3 text-amber-300">★ {Number(p.rating).toFixed(1)}</td>
              <td className="px-3 py-3">
                <div className="flex justify-end">
                  <Btn variant="danger" onClick={() => setToDelete(p)}><i className="fa-solid fa-trash" /></Btn>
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

      <Modal open={adding} onClose={() => setAdding(false)} title="Add place" maxWidth="max-w-2xl">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Name (English)" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
          <Field label="Name (Arabic)" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} dir="rtl" />
          <Field label="Governorate (EN)" value={form.governorateEn} onChange={(e) => setForm({ ...form, governorateEn: e.target.value })} />
          <Field label="Governorate (AR)" value={form.governorateAr} onChange={(e) => setForm({ ...form, governorateAr: e.target.value })} dir="rtl" />
          <Field label="Latitude" type="number" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
          <Field label="Longitude" type="number" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
          <Field label="Open time" type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} />
          <Field label="Close time" type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
          <Select label="Category" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">— none —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
          </Select>
          <Field label="Booking URL" value={form.bookingUrl} onChange={(e) => setForm({ ...form, bookingUrl: e.target.value })} />
          <label className="flex flex-col gap-1.5 col-span-2">
            <span className="text-white/70 text-xs font-medium">Description (English)</span>
            <textarea rows={2} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
              className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-white/50 resize-none" />
          </label>
          <label className="flex flex-col gap-1.5 col-span-2">
            <span className="text-white/70 text-xs font-medium">Description (Arabic)</span>
            <textarea rows={2} dir="rtl" value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
              className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-white/50 resize-none" />
          </label>
          {/* Ticket prices */}
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white/70 text-xs font-medium">Ticket prices</span>
              <Btn variant="ghost" type="button" onClick={addPrice}><i className="fa-solid fa-plus mr-1" />Add price</Btn>
            </div>
            {form.prices.length === 0 ? (
              <p className="text-white/40 text-xs">No ticket prices added.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {form.prices.map((row, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <Select label={i === 0 ? 'Category' : undefined} value={row.visitorCategoryEn}
                      onChange={(e) => updatePrice(i, 'visitorCategoryEn', e.target.value)} options={VISITOR_CATEGORIES} className="flex-1" />
                    <Select label={i === 0 ? 'Nationality' : undefined} value={row.visitorNationalityEn}
                      onChange={(e) => updatePrice(i, 'visitorNationalityEn', e.target.value)} options={NATIONALITIES} className="flex-1" />
                    <Field label={i === 0 ? 'Price' : undefined} type="number" min="0" value={row.price}
                      onChange={(e) => updatePrice(i, 'price', e.target.value)} className="w-28" />
                    <Btn variant="danger" type="button" onClick={() => removePrice(i)}><i className="fa-solid fa-trash" /></Btn>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1.5 col-span-2">
            <span className="text-white/70 text-xs font-medium">Images (one or more)</span>
            <input type="file" accept="image/*" multiple onChange={(e) => setImages(Array.from(e.target.files || []))}
              className="text-white/70 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-white file:text-sm" />
            {images.length > 0 && <span className="text-white/40 text-xs">{images.length} file(s) selected</span>}
          </label>
        </div>
        <div className="flex justify-end gap-3 mt-5">
          <Btn variant="ghost" onClick={() => setAdding(false)}>Cancel</Btn>
          <Btn onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Add place'}</Btn>
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete Place"
        message={`Delete "${toDelete?.name}"? This cannot be undone.`}
      />
    </Panel>
  );
}
