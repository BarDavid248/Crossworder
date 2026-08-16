import { useRef, useState } from 'react'

type Props = {
  onImage: (file: File) => void
  error?: boolean
}

export function ImageLoader({ onImage, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function accept(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return
    onImage(file)
  }

  return (
    <div
      className={`dropzone${dragging ? ' dropzone--active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        accept(e.dataTransfer.files[0])
      }}
      onClick={() => inputRef.current?.click()}
    >
      <p className="dropzone-title">תשבץ חדש</p>
      <p>גררו לכאן תמונה או סריקה, או לחצו כדי לבחור קובץ.</p>
      {error && <p className="error">אין קשר עם השרת — ודאו שהוא פועל.</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => accept(e.target.files?.[0])}
      />
    </div>
  )
}
