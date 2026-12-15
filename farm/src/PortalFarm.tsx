import { useEffect, useState } from 'react'

const portal = import.meta.env.VITE_TCMS_PORTAL_URL
const origin = portal ? new URL(portal).origin : ''
type Visit = { id: string; visitorName: string; affiliation: string; visitedOn: string }
type FarmRequest = { operation: string; payload?: Record<string, string> }

export default function PortalFarm() {
  const [status, setStatus] = useState('Open Farm from the TCMS Portal.')
  const [available, setAvailable] = useState(false)
  const [administrator, setAdministrator] = useState(false)
  const [points, setPoints] = useState<{ code: string; name: string }[]>([])
  const [visits, setVisits] = useState<Visit[]>([])
  const [visitStatus, setVisitStatus] = useState('')

  function request(operation: string, payload?: FarmRequest['payload']) {
    if (!origin || !window.opener) return
    window.dispatchEvent(new CustomEvent<FarmRequest>('tcms3-request', { detail: { operation, payload } }))
  }

  useEffect(() => {
    if (!origin || !window.opener) return
    const opener = window.opener
    let pending = ''
    let operation = ''
    let timer: number | undefined
    function send(next: string, payload?: FarmRequest['payload']) {
      window.clearTimeout(timer)
      pending = crypto.randomUUID()
      operation = next
      opener.postMessage({ type: 'tcms.module.request', version: 1, module: 'TCMS3', id: pending, operation, payload }, origin)
      timer = window.setTimeout(() => {
        pending = ''
        setAvailable(false)
        setAdministrator(false)
        setPoints([])
        setVisits([])
        setStatus('The Portal is unavailable. Open Farm again from the Portal.')
      }, 10000)
    }
    function receive(event: MessageEvent) {
      const data = event.data
      if (event.origin !== origin || event.source !== opener || data?.version !== 1 || data?.module !== 'TCMS3') return
      if (data.type === 'tcms.module.closed') {
        pending = ''
        window.clearTimeout(timer)
        setAvailable(false)
        setAdministrator(false)
        setPoints([])
        setVisits([])
        setVisitStatus('')
        setStatus('Your Portal session ended. Open Farm again from the Portal.')
        return
      }
      if (data.type !== 'tcms.module.response' || !pending || data.id !== pending) return
      pending = ''
      window.clearTimeout(timer)
      if (data.ok !== true) {
        setAvailable(false)
        setAdministrator(false)
        setPoints([])
        setVisits([])
        setStatus(data.error === 'SERVICE_UNAVAILABLE' ? 'Farm access is temporarily unavailable.' : 'Farm access is unavailable for this session.')
      } else if (operation === 'points.read') {
        setPoints(Array.isArray(data.result) ? data.result : [])
      } else if (operation === 'visits.read') {
        setVisits(Array.isArray(data.result) ? data.result : [])
        setVisitStatus(data.result?.length ? '' : 'No Farm visits recorded.')
      } else if (operation === 'visits.create') {
        setVisitStatus('Farm visit saved.')
        send('visits.read')
      } else {
        const approved = data.result?.state === 'approved'
        setAvailable(approved && data.result?.permissions?.includes('farm.points.read') === true)
        setAdministrator(approved && data.result?.permissions?.includes('farm.access.review') === true)
        setStatus(approved ? 'Farm access approved.' : `Farm access: ${data.result?.state || 'none'}.`)
      }
    }
    function onRequest(event: Event) {
      const { operation: next, payload } = (event as CustomEvent<FarmRequest>).detail
      send(next, payload)
    }
    window.addEventListener('message', receive)
    window.addEventListener('tcms3-request', onRequest)
    send('access.status')
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', receive)
      window.removeEventListener('tcms3-request', onRequest)
    }
  }, [])

  return <main>
    <h1>Mecuzi Digital Farm</h1>
    <p role="status">{status}</p>
    {origin && window.opener && <>
      <button onClick={() => request('access.request')}>Request Farm access</button>{' '}
      {available && <button onClick={() => request('points.read')}>View production points</button>}
    </>}
    {points.length > 0 && <ul>{points.map(point => <li key={point.code}>{point.name}</li>)}</ul>}
    {administrator && <section>
      <h2>Farm administration</h2>
      <h3>Farm visits</h3>
      <button onClick={() => request('visits.read')}>Show recent Farm visits</button>
      <form onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        request('visits.create', {
          visitorName: String(fields.get('visitorName')), affiliation: String(fields.get('affiliation')),
          visitedOn: String(fields.get('visitedOn')), requestId: crypto.randomUUID(),
        })
      }}>
        <label>Visitor name<input name="visitorName" maxLength={120} required /></label>
        <label>Organization<input name="affiliation" maxLength={120} /></label>
        <label>Visit date<input name="visitedOn" type="date" required /></label>
        <button>Save Farm visit</button>
      </form>
      {visitStatus && <p role="status">{visitStatus}</p>}
      {visits.length > 0 && <ul>{visits.map(visit => <li key={visit.id}>
        {visit.visitedOn} · {visit.visitorName}{visit.affiliation && ` · ${visit.affiliation}`}
      </li>)}</ul>}
    </section>}
    {portal && <p><a href={portal}>Back to Portal</a></p>}
  </main>
}
