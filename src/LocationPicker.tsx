// Global country and state/region pickers for onboarding (ISO 3166 data from GET /taxonomy).
import { useEffect, useMemo, useState } from 'react'
import { runnerApi, type Country, type Taxonomy } from './lib/api/runner'

/** Turns a stored nationality (a country name, or an old adjective such as "Nigerian") into a country name. */
export function nationalityCountry(value: string, taxonomy: Taxonomy) {
  if (!value) return ''
  const legacy = taxonomy.legacy_nationalities?.[value]
  if (legacy) return legacy
  return taxonomy.countries?.find(country => country.name.toLowerCase() === value.toLowerCase())?.name || value
}

/** Splits a stored location ("Lagos, Nigeria", "Nigeria", or an old bare state "Lagos") into its parts. */
export function splitLocation(value: string, countries: Country[], fallbackCountry: string) {
  const find = (name: string) => countries.find(country => country.name.toLowerCase() === name.trim().toLowerCase())
  if (!value) return { country: find(fallbackCountry)?.name || '', region: '' }
  const comma = value.lastIndexOf(',')
  if (comma > 0 && find(value.slice(comma + 1))) return { country: find(value.slice(comma + 1))!.name, region: value.slice(0, comma).trim() }
  if (find(value)) return { country: find(value)!.name, region: '' }
  // Older profiles stored only a Nigerian state, or a scope such as "Anywhere / Remote".
  if (/remote|worldwide|africa-wide/i.test(value)) return { country: find(fallbackCountry)?.name || '', region: '' }
  return { country: 'Nigeria', region: value }
}

export function joinLocation(country: string, region: string) { return region ? `${region}, ${country}` : country }

export function NationalitySelect({ value, onChange, taxonomy }: { value: string; onChange: (value: string) => void; taxonomy: Taxonomy }) {
  const countries = taxonomy.countries || []
  const current = nationalityCountry(value, taxonomy)
  return <label>Nationality<select value={current} onChange={event => onChange(event.target.value)} required autoComplete="country-name">
    <option value="" disabled>Select your country of citizenship</option>
    {current && !countries.some(country => country.name === current) && <option>{current}</option>}
    {countries.map(country => <option key={country.code} value={country.name}>{country.name}</option>)}
  </select></label>
}

export function LocationPicker({ value, onChange, taxonomy, fallbackCountry }: { value: string; onChange: (value: string) => void; taxonomy: Taxonomy; fallbackCountry: string }) {
  const countries = useMemo(() => taxonomy.countries || [], [taxonomy])
  const initial = useMemo(() => splitLocation(value, countries, fallbackCountry), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [country, setCountry] = useState(initial.country)
  const [region, setRegion] = useState(initial.region)
  const [regions, setRegions] = useState<{ label: string; items: string[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const selected = countries.find(item => item.name === country)

  useEffect(() => { if (country) onChange(joinLocation(country, region)) }, [country, region]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!selected?.has_regions) { setRegions(null); return }
    let active = true; setLoading(true)
    runnerApi.regions(selected.code).then(result => { if (active) setRegions({ label: result.region_label, items: result.regions }) }).catch(() => { if (active) setRegions(null) }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [selected?.code, selected?.has_regions])

  const regionLabel = selected?.region_label || 'State / region'
  return <div className="location-picker">
    <label>Country<select value={country} onChange={event => { setCountry(event.target.value); setRegion('') }} required autoComplete="country-name">
      <option value="" disabled>Select a country</option>
      {countries.map(item => <option key={item.code} value={item.name}>{item.name}</option>)}
    </select></label>
    {selected?.has_regions && <label>{regionLabel}<select value={region} onChange={event => setRegion(event.target.value)} disabled={loading || !regions} aria-busy={loading} autoComplete="address-level1">
      <option value="">{loading ? 'Loading…' : `Select a ${regionLabel.toLowerCase()} (optional)`}</option>
      {region && regions && !regions.items.includes(region) && <option>{region}</option>}
      {regions?.items.map(item => <option key={item}>{item}</option>)}
    </select></label>}
  </div>
}
