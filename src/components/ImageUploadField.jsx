import { useEffect, useId, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Input, ProductImage } from './ui';

/** เลือกไฟล์หรือวาง URL อย่างใดอย่างหนึ่ง การอัปโหลดเกิดตอนกดบันทึก */
export default function ImageUploadField({ url, file, onUrlChange, onFileChange, disabled }) {
  const id = useId();
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <fieldset className="space-y-3">
      <legend className="ds-label">รูปสินค้า</legend>
      <div className="flex items-center gap-4">
        <ProductImage src={preview ?? url} className="size-24" />
        <div className="min-w-0">
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled}
            onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
            className="peer sr-only"
          />
          <label htmlFor={id} className="ds-btn ds-btn-secondary cursor-pointer peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-info">
            <ImagePlus aria-hidden="true" />{preview || url ? 'เปลี่ยนรูป' : 'เลือกรูป'}
          </label>
          <p className="ds-hint">{file ? file.name : 'PNG, JPG หรือ WEBP แนะนำ 800 × 800 พิกเซล'}</p>
        </div>
      </div>
      {!file && <Input label="หรือใส่ลิงก์รูป" type="url" value={url} disabled={disabled} onChange={(event) => onUrlChange(event.target.value)} />}
    </fieldset>
  );
}
