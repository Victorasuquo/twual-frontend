// Runner profile at /app/profile: photo, name and bio, plus a read-only summary of their Twual
// activity. Editing interests, location and the rest stays in Settings. Backend: routers/profile_card.py.
import { FormEvent, useEffect, useRef, useState } from 'react'
import { ApiError, auth, request } from './lib/api'
import './styles/profile.css'

export type ProfileCard = {
  full_name: string; email: string; bio: string | null; avatar_url: string | null; has_uploaded_avatar: boolean
  member_since: string; plan: 'pro' | 'free'; pro_until: string | null; email_verified: boolean
  nationality: string | null; location: string | null; career_stage: string | null; education_level: string | null
  interests: string[]; skills: string[]; completion_percent: number
  stats: { locked: number; active_applications: number; submitted: number; landed: number; opportunities_seen: number; reels_watched: number; watch_minutes: number }
}

export const profileApi = {
  get: () => request<ProfileCard>('/me/profile-card', { headers: auth() }),
  update: (body: { full_name?: string; bio?: string }) => request<ProfileCard>('/me/profile-card', { method: 'PATCH', headers: auth(), body: JSON.stringify(body) }),
  upload: (file: File) => { const form = new FormData(); form.append('file', file); return request<ProfileCard>('/me/avatar', { method: 'POST', headers: auth(), body: form }) },
  removePhoto: () => request<ProfileCard>('/me/avatar', { method: 'DELETE', headers: auth() }),
}

const BIO_MAX = 280
const message = (reason: unknown, fallback: string) => reason instanceof ApiError && reason.message ? reason.message : fallback
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 't'
const since = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

export function ProfileView({ onChanged }: { onChanged?: () => void }) {
  const [card, setCard] = useState<ProfileCard | null>(null); const [error, setError] = useState('')
  const [name, setName] = useState(''); const [bio, setBio] = useState('')
  const [saving, setSaving] = useState(false); const [saved, setSaved] = useState(''); const [formError, setFormError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false); const [photoError, setPhotoError] = useState(''); const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const apply = (next: ProfileCard) => { setCard(next); setName(next.full_name); setBio(next.bio || '') }
  useEffect(() => { profileApi.get().then(apply).catch(reason => setError(message(reason, 'Your profile did not load. Try again.'))) }, [])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const dirty = card && (name.trim() !== card.full_name || bio.trim() !== (card.bio || ''))
  const save = async (event: FormEvent) => {
    event.preventDefault(); if (!card || !dirty) return
    if (!name.trim()) return setFormError('Add your name.')
    setSaving(true); setFormError(''); setSaved('')
    try { apply(await profileApi.update({ full_name: name.trim(), bio: bio.trim() })); setSaved('Saved'); onChanged?.() } catch (reason) { setFormError(message(reason, 'That did not save. Try again.')) } finally { setSaving(false) }
  }
  const pick = async (file: File | undefined) => {
    if (!file) return
    setPhotoError('')
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setPhotoError('Use a PNG, JPG or WebP image.')
    if (file.size > 5 * 1024 * 1024) return setPhotoError('Images must be 5 MB or smaller.')
    setPreview(URL.createObjectURL(file)); setPhotoBusy(true)
    try { apply(await profileApi.upload(file)); onChanged?.() } catch (reason) { setPhotoError(message(reason, 'The photo did not upload. Try again.')) } finally { setPhotoBusy(false); setPreview(null); if (fileRef.current) fileRef.current.value = '' }
  }
  const remove = async () => { setPhotoBusy(true); setPhotoError(''); try { apply(await profileApi.removePhoto()); onChanged?.() } catch (reason) { setPhotoError(message(reason, 'The photo was not removed. Try again.')) } finally { setPhotoBusy(false) } }

  if (error) return <div className="runner-empty" role="alert"><h2>Profile unavailable</h2><p>{error}</p><button className="button button-dark" onClick={() => { setError(''); profileApi.get().then(apply).catch(reason => setError(message(reason, 'Your profile did not load.'))) }}>Try again</button></div>
  if (!card) return <p className="runner-status" aria-busy="true">Loading your profile…</p>
  const photo = preview || card.avatar_url
  const stats: Array<[string, number, string]> = [
    ['Locked', card.stats.locked, '/app/locker'], ['Applying', card.stats.active_applications, '/app/tracker'], ['Submitted', card.stats.submitted, '/app/tracker'],
    ['Landed', card.stats.landed, '/app/tracker'], ['Opportunities seen', card.stats.opportunities_seen, '/app'], ['Reels watched', card.stats.reels_watched, '/reels'],
  ]
  const facts: Array<[string, string | null]> = [['Based in', card.location], ['Nationality', card.nationality], ['Stage', card.career_stage], ['Education', card.education_level]]

  return <div className="pf">
    <section className="pf-card" aria-labelledby="pf-identity">
      <div className="pf-photo">
        <div className={`pf-avatar${photoBusy ? ' is-busy' : ''}`}>{photo ? <img src={photo} alt="Your profile photo" /> : <span aria-hidden="true">{initials(card.full_name)}</span>}{photoBusy && <i className="pf-spinner" aria-hidden="true" />}</div>
        <div className="pf-photo-actions">
          <input ref={fileRef} id="pf-file" type="file" accept="image/png,image/jpeg,image/webp" className="pf-file" onChange={event => void pick(event.target.files?.[0])} disabled={photoBusy} />
          <label htmlFor="pf-file" className="button button-dark button-small" aria-disabled={photoBusy}>{card.has_uploaded_avatar || card.avatar_url ? 'Change photo' : 'Upload photo'}</label>
          {card.has_uploaded_avatar && <button type="button" className="quiet-button" onClick={() => void remove()} disabled={photoBusy}>Remove</button>}
          <small>Square works best. PNG, JPG or WebP, up to 5 MB.</small>
          {photoError && <p className="form-error" role="alert">{photoError}</p>}
        </div>
      </div>
      <form className="pf-form" onSubmit={save}>
        <h2 id="pf-identity" className="pf-sr">Your name and bio</h2>
        <label>Name<input value={name} onChange={event => { setName(event.target.value); setSaved('') }} maxLength={160} autoComplete="name" required /></label>
        <label>Bio<textarea value={bio} onChange={event => { setBio(event.target.value.slice(0, BIO_MAX)); setSaved('') }} rows={3} maxLength={BIO_MAX} placeholder="A line about you, e.g. Final-year engineering student in Enugu, looking for funded master's programmes." /><span className={`pf-count${bio.length > BIO_MAX - 20 ? ' is-near' : ''}`} aria-live="polite">{bio.length}/{BIO_MAX}</span></label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="pf-form-actions"><button className="button button-accent" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save profile'}</button>{saved && <span className="pf-saved" role="status">✓ {saved}</span>}</div>
      </form>
    </section>

    <section className="pf-summary" aria-labelledby="pf-summary-title">
      <header><h2 id="pf-summary-title">Your Twual so far</h2><p>{card.plan === 'pro' ? <span className="pf-pro">Twual Pro</span> : <span className="pf-free">Free plan</span>} · Member since {since(card.member_since)}{card.email_verified ? '' : ' · Email not verified'}</p></header>
      <ul className="pf-stats">{stats.map(([label, value, href]) => <li key={label}><a href={href}><strong>{value.toLocaleString('en-NG')}</strong><span>{label}</span></a></li>)}</ul>
      <div className="pf-about">
        <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || <span className="pf-missing">Not added</span>}</dd></div>)}</dl>
        {card.interests.length > 0 && <div><h3>Interested in</h3><p className="pf-chips">{card.interests.map(item => <span key={item}>{item}</span>)}</p></div>}
        {card.skills.length > 0 && <div><h3>Skills</h3><p className="pf-chips pf-chips-soft">{card.skills.map(item => <span key={item}>{item}</span>)}</p></div>}
        <p className="pf-foot"><span className="pf-meter" aria-hidden="true"><i style={{ width: `${card.completion_percent}%` }} /></span>Profile {card.completion_percent}% complete · <a href="/app/settings">Edit interests and details in Settings</a></p>
      </div>
    </section>
  </div>
}
