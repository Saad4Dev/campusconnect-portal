import { Alert, Button } from '@mui/material'
import { useBackendAvailability } from '../context/BackendAvailability'
export function BackendStatus({ preview = false }: { preview?: boolean }) {
  const { unavailable, checking, retry } = useBackendAvailability()
  if (!unavailable) return null
  return <Alert severity="warning" className="backend-status" action={<Button color="inherit" size="small" disabled={checking} onClick={retry}>{checking ? 'Checking…' : 'Retry'}</Button>}>
    {preview ? 'Live campus services are temporarily unavailable. Your guest preview remains fully available on this device.' : 'Live campus services are temporarily unavailable. Sign-in and saved campus records may be affected. Please try again shortly; guest preview is still available.'}
  </Alert>
}
