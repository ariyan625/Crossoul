import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Trash2, Pencil, X, Check, ChevronUp, ChevronDown, CalendarClock, ImagePlus, Loader2, Coffee, Eye, EyeOff } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'
import { compressImage } from '../../lib/imageCompression'
import { dealLive } from '../../lib/deals'

export interface MenuItem {
  id: string
  cafe_id: string
  section: string
  name: string
  description: string | null
  price: number | null
  discount_percent: number
  image_url: string | null
  max_claims: number | null
  discount_starts_at: string | null
  discount_ends_at: string | null
  is_available: boolean
  sort: number
}

const MenuTab: React.FC<{ cafeId: string }> = ({ cafeId }) => {
  const { showToast } = useToast()
  const [items, setItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [missingTable, setMissingTable] = useState(false)
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [adding, setAdding] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('cafe_menu_items').select('*').eq('cafe_id', cafeId).order('sort', { ascending: true })
    if (error) {
      // 42P01 = relation does not exist → migration not applied yet
      if (error.code === '42P01' || /does not exist/i.test(error.message)) setMissingTable(true)
    } else {
      setItems((data ?? []) as MenuItem[])
    }
    setLoading(false)
  }, [cafeId])

  useEffect(() => { fetch() }, [fetch])

  const sections = useMemo(() => {
    const map = new Map<string, MenuItem[]>()
    for (const it of items) { (map.get(it.section) ?? map.set(it.section, []).get(it.section)!).push(it) }
    for (const arr of map.values()) arr.sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name))
    return Array.from(map.entries())
  }, [items])

  // Reorder within a section — reindex sort by new position
  const move = async (it: MenuItem, dir: -1 | 1) => {
    const sec = items.filter(x => x.section === it.section).sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name))
    const i = sec.findIndex(x => x.id === it.id); const j = i + dir
    if (j < 0 || j >= sec.length) return
    ;[sec[i], sec[j]] = [sec[j], sec[i]]
    const updates = sec.map((x, k) => ({ id: x.id, sort: k }))
    setItems(prev => prev.map(x => { const u = updates.find(u => u.id === x.id); return u ? { ...x, sort: u.sort } : x }))
    await Promise.all(updates.map(u => supabase.from('cafe_menu_items').update({ sort: u.sort }).eq('id', u.id)))
  }

  const toggleAvail = async (it: MenuItem) => {
    setItems(prev => prev.map(x => x.id === it.id ? { ...x, is_available: !x.is_available } : x))
    await supabase.from('cafe_menu_items').update({ is_available: !it.is_available }).eq('id', it.id)
  }
  const remove = async (it: MenuItem) => {
    setItems(prev => prev.filter(x => x.id !== it.id))
    const { error } = await supabase.from('cafe_menu_items').delete().eq('id', it.id)
    if (error) { showToast('Delete failed', 'error'); fetch() }
  }

  if (missingTable) return (
    <div className="b-content cx-cafe-pad">
      <div className="cx-card" style={{ padding: '1.5rem', borderRadius: 'var(--r-xl)', textAlign: 'center' }}>
        <Coffee size={28} strokeWidth={1.5} color="var(--text-3)" />
        <p style={{ fontWeight: 800, color: 'var(--text-1)', margin: '0.6rem 0 0.3rem' }}>Menu not set up yet</p>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-3)', margin: 0, lineHeight: 1.5 }}>
          Run migration <code style={{ background: 'var(--bg-3)', padding: '1px 6px', borderRadius: 5 }}>037_cafe_menu_items.sql</code> in Supabase, then reload.
        </p>
      </div>
    </div>
  )

  return (
    <div className="cx-cafe-pad" style={{ paddingBottom: '6rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.02em' }}>Menu</h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-3)' }}>{items.length} item{items.length === 1 ? '' : 's'}</p>
        </div>
        <button onClick={() => setAdding(true)} style={primaryBtn}><Plus size={16} strokeWidth={2.4} /> Add item</button>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-3)' }}>Loading…</div>
      ) : items.length === 0 ? (
        <div className="cx-card" style={{ padding: '2rem 1.25rem', borderRadius: 'var(--r-xl)', textAlign: 'center' }}>
          <p style={{ fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>No items yet</p>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-3)', margin: '0.3rem 0 0' }}>Add your first dish or drink.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {sections.map(([section, rows]) => (
            <div key={section}>
              <p style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-3)', margin: '0 0 0.5rem 0.25rem' }}>{section}</p>
              <div className="cx-card" style={{ borderRadius: 'var(--r-xl)', overflow: 'hidden' }}>
                {rows.map((it, i) => (
                  <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 0.875rem', borderTop: i ? '1px solid var(--sep-2)' : 'none', opacity: it.is_available ? 1 : 0.5 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
                      <button onClick={() => move(it, -1)} title="Move up" style={{ ...iconBtn, width: 22, height: 18 }}><ChevronUp size={14} /></button>
                      <button onClick={() => move(it, 1)} title="Move down" style={{ ...iconBtn, width: 22, height: 18 }}><ChevronDown size={14} /></button>
                    </div>
                    {it.image_url && <img src={it.image_url} alt="" style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-1)' }}>{it.name}</span>
                        {it.discount_percent > 0 && (it.discount_starts_at || it.discount_ends_at) && (
                          <span title="Scheduled deal" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: '0.58rem', fontWeight: 800, color: dealLive(it) ? '#16a34a' : 'var(--text-3)', background: 'var(--bg-3)', padding: '1px 5px', borderRadius: 5 }}><CalendarClock size={10} /> {dealLive(it) ? 'LIVE' : 'SCHED'}</span>
                        )}
                        {it.max_claims != null && <span title="Stock cap" style={{ fontSize: '0.58rem', fontWeight: 800, color: 'var(--text-3)' }}>CAP {it.max_claims}</span>}
                      </div>
                      {it.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.description}</div>}
                    </div>
                    {it.price != null && (
                      it.discount_percent > 0 ? (
                        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, lineHeight: 1.1 }}>
                          <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#16a34a' }}>{it.discount_percent}% OFF</span>
                          <span style={{ fontWeight: 800, color: 'var(--text-1)', fontSize: '0.9rem' }}>
                            ₹{Math.round(Number(it.price) * (1 - it.discount_percent / 100))}
                            <span style={{ fontWeight: 600, fontSize: '0.72rem', color: 'var(--text-4)', textDecoration: 'line-through', marginLeft: 4 }}>₹{Number(it.price).toFixed(0)}</span>
                          </span>
                        </span>
                      ) : <span style={{ fontWeight: 800, color: 'var(--text-1)', fontSize: '0.9rem', flexShrink: 0 }}>₹{Number(it.price).toFixed(0)}</span>
                    )}
                    <button onClick={() => toggleAvail(it)} title={it.is_available ? 'Hide' : 'Show'} style={iconBtn}>{it.is_available ? <Eye size={15} /> : <EyeOff size={15} />}</button>
                    <button onClick={() => setEditing(it)} title="Edit" style={iconBtn}><Pencil size={15} /></button>
                    <button onClick={() => remove(it)} title="Delete" style={{ ...iconBtn, color: 'var(--red)' }}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {(adding || editing) && (
        <ItemEditor
          cafeId={cafeId}
          item={editing}
          nextSort={items.length}
          sectionsList={Array.from(new Set(items.map(i => i.section)))}
          onClose={() => { setAdding(false); setEditing(null) }}
          onSaved={(saved) => {
            setItems(prev => {
              const exists = prev.some(p => p.id === saved.id)
              return exists ? prev.map(p => p.id === saved.id ? saved : p) : [...prev, saved]
            })
            setAdding(false); setEditing(null)
          }}
        />
      )}
    </div>
  )
}

const ItemEditor: React.FC<{
  cafeId: string; item: MenuItem | null; nextSort: number; sectionsList: string[]
  onClose: () => void; onSaved: (it: MenuItem) => void
}> = ({ cafeId, item, nextSort, sectionsList, onClose, onSaved }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [section, setSection] = useState(item?.section ?? (sectionsList[0] ?? 'Menu'))
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : '')
  const [discount, setDiscount] = useState(item?.discount_percent ? String(item.discount_percent) : '')
  const [desc, setDesc] = useState(item?.description ?? '')
  const [imageUrl, setImageUrl] = useState(item?.image_url ?? '')
  const [maxClaims, setMaxClaims] = useState(item?.max_claims != null ? String(item.max_claims) : '')
  const toLocalInput = (iso: string | null | undefined) => {
    if (!iso) return ''
    const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
  }
  const [startsAt, setStartsAt] = useState(toLocalInput(item?.discount_starts_at))
  const [endsAt, setEndsAt] = useState(toLocalInput(item?.discount_ends_at))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f || !user) return
    setUploading(true)
    const compressed = await compressImage(f).catch(() => f)
    const fname = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${(compressed.name || f.name).split('.').pop() || 'jpg'}`
    const { error } = await supabase.storage.from('cafe-media').upload(fname, compressed)
    if (!error) setImageUrl(supabase.storage.from('cafe-media').getPublicUrl(fname).data.publicUrl)
    else showToast('Photo upload failed', 'error')
    setUploading(false)
  }

  const hasDiscount = Number(discount) > 0
  const save = async () => {
    if (!name.trim()) return
    setSaving(true)
    const payload = {
      cafe_id: cafeId, name: name.trim(), section: section.trim() || 'Menu',
      description: desc.trim() || null,
      price: price.trim() ? Number(price) : null,
      discount_percent: Math.max(0, Math.min(90, Number(discount) || 0)),
      image_url: imageUrl || null,
      max_claims: hasDiscount && maxClaims.trim() ? Number(maxClaims) : null,
      discount_starts_at: hasDiscount && startsAt ? new Date(startsAt).toISOString() : null,
      discount_ends_at: hasDiscount && endsAt ? new Date(endsAt).toISOString() : null,
    }
    let res
    if (item) res = await supabase.from('cafe_menu_items').update(payload).eq('id', item.id).select('*').single()
    else res = await supabase.from('cafe_menu_items').insert({ ...payload, sort: nextSort }).select('*').single()
    setSaving(false)
    if (res.error) { showToast(res.error.message, 'error'); return }
    onSaved(res.data as MenuItem)
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, background: 'var(--bg-1)', borderTopLeftRadius: 'var(--r-xl)', borderTopRightRadius: 'var(--r-xl)', border: '1px solid var(--sep-2)', borderBottom: 'none', padding: '1.25rem 1.25rem 1.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-1)' }}>{item ? 'Edit item' : 'Add item'}</h3>
          <button onClick={onClose} style={{ ...iconBtn, width: 34, height: 34 }}><X size={18} /></button>
        </div>
        <input autoFocus placeholder="Item name" value={name} onChange={e => setName(e.target.value)} style={fieldStyle} />
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <input placeholder="Section (e.g. Coffee)" value={section} onChange={e => setSection(e.target.value)} style={{ ...fieldStyle, flex: 1 }} list="cx-menu-sections" />
          <datalist id="cx-menu-sections">{sectionsList.map(s => <option key={s} value={s} />)}</datalist>
          <input placeholder="₹ Price" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} style={{ ...fieldStyle, width: 92 }} />
          <input placeholder="% off" inputMode="numeric" value={discount} onChange={e => setDiscount(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} style={{ ...fieldStyle, width: 70 }} title="Discount %" />
        </div>
        {price.trim() && Number(discount) > 0 && (
          <p style={{ margin: '-0.3rem 0 0', fontSize: '0.76rem', color: '#16a34a', fontWeight: 700 }}>
            Students pay ₹{Math.round(Number(price) * (1 - Number(discount) / 100))} (was ₹{Number(price).toFixed(0)})
          </p>
        )}
        <textarea placeholder="Description (optional)" value={desc} onChange={e => setDesc(e.target.value.slice(0, 200))} rows={2} style={{ ...fieldStyle, resize: 'none' }} />

        {/* Item photo */}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
        <button onClick={() => !uploading && fileRef.current?.click()} style={{ ...fieldStyle, display: 'flex', alignItems: 'center', justifyContent: imageUrl ? 'space-between' : 'flex-start', cursor: 'pointer' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-2)', fontWeight: 600 }}>
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} {imageUrl ? 'Change photo' : 'Add item photo'}
          </span>
          {imageUrl && <img src={imageUrl} alt="" style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover' }} />}
        </button>

        {/* Deal options — only when a discount is set */}
        {hasDiscount && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', padding: '0.75rem', background: 'var(--bg-2)', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)' }}>
            <span style={{ fontSize: '0.66rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#16a34a' }}>Deal options</span>
            <input placeholder="Max claims (blank = unlimited)" inputMode="numeric" value={maxClaims} onChange={e => setMaxClaims(e.target.value.replace(/[^0-9]/g, ''))} style={fieldStyle} />
            <label style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 600 }}>Starts (optional)
              <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} style={{ ...fieldStyle, marginTop: 4 }} /></label>
            <label style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 600 }}>Ends (optional)
              <input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} style={{ ...fieldStyle, marginTop: 4 }} /></label>
          </div>
        )}

        <button onClick={save} disabled={saving || !name.trim()} style={{ ...primaryBtn, justifyContent: 'center', opacity: (saving || !name.trim()) ? 0.6 : 1 }}>
          <Check size={16} strokeWidth={2.4} /> {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

const primaryBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 1rem', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--text-1)', color: 'var(--bg-1)', fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }
const iconBtn: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--text-3)', cursor: 'pointer', flexShrink: 0 }
const fieldStyle: React.CSSProperties = { padding: '0.7rem 0.85rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'var(--bg-2)', color: 'var(--text-1)', fontFamily: 'var(--font)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }

export default MenuTab
