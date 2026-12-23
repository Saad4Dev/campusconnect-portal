import { useId, useState, type ChangeEvent } from 'react'
import { TextField, IconButton, InputAdornment } from '@mui/material'
import { Eye, EyeOff } from 'lucide-react'
export function PasswordField({ label = 'Password', value, onChange, autoComplete, minimum = 1, helperText, disabled = false }: { label?: string; value: string; onChange: (event: ChangeEvent<HTMLInputElement>) => void; autoComplete?: string; minimum?: number; helperText?: string; disabled?: boolean }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return <TextField id={id} required fullWidth label={label} value={value} onChange={onChange} disabled={disabled} type={visible ? 'text' : 'password'} autoComplete={autoComplete} helperText={helperText}
    slotProps={{ htmlInput: { minLength: minimum, maxLength: 128 }, input: { endAdornment: <InputAdornment position="end"><IconButton type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} edge="end" onMouseDown={e => e.preventDefault()} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</IconButton></InputAdornment> } }} />
}
